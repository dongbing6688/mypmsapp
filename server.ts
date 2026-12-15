import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientUpstreamError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('UNAVAILABLE') ||
    raw.includes('"code":503') ||
    raw.includes('503') ||
    raw.includes('high demand')
  );
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= maxRetries || !isTransientUpstreamError(err)) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

function getUpstreamErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API 密钥无效或无权限，请在 Settings > Secrets 面板检查 GEMINI_API_KEY 配置。',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI 服务当前请求配额已达上限，请稍后重试。',
    };
  }
  if (isTransientUpstreamError(err)) {
    return {
      status: 503,
      message: 'AI 模型当前处于高负载高峰期（503），请点击重试或稍候几秒再试。',
    };
  }
  return {
    status: 500,
    message: `AI 推理服务暂时不可用：${raw}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Endpoint 1: AI Multi-round Handoff Summary for Scan Screen
  app.post('/api/ai/handoff-summary', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板配置后使用移动端 AI 接力摘要。',
      });
      return;
    }

    const { component, tasks } = req.body ?? {};
    if (!component || !Array.isArray(tasks)) {
      res.status(400).json({ error: '缺少组件或工序上下文参数。' });
      return;
    }

    try {
      const prompt = [
        '你是一名装备制造车间的资深工艺主管，正在为即将扫码接力作业的一线工人生成移动端交接摘要。',
        '请严格基于以下真实的组件台账、多轮历史打卡记录、当前中断挂起信息生成结构化中文交接摘要，不要编造未提供的数据：',
        JSON.stringify({ component, tasks }, null, 2),
        '要求：',
        '1. previousRoundsSummary：简明扼要汇总前几轮已经完成的工作内容与累计工时进度（控制在60字以内）；',
        '2. lastInterruptReason：说明最近一次中断挂起的原因、协调人及当前物料/技术阻塞情况（若未曾中断则明确写“暂无中断记录，可按正常节拍接续推进”）；',
        '3. stuckComponentOrNode：明确指出当前卡在哪个具体组件、工位或前置节点（控制在45字以内）；',
        '4. nextShiftChecklist：给出2到3条接手工人开工前必须核对的现场检查要点（每条不超过24字）；',
        '5. riskLevel：存在当前挂起/未齐套锁定填 high，有过历史中断或临近定额填 medium，否则填 low。',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              '你是新恩智能车间MES现场交接助手。输出必须严谨、简洁、可直接指导一线装配技师开工，禁止输出Markdown代码块或多余寒暄。',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                previousRoundsSummary: { type: Type.STRING },
                lastInterruptReason: { type: Type.STRING },
                stuckComponentOrNode: { type: Type.STRING },
                nextShiftChecklist: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                riskLevel: { type: Type.STRING },
              },
              required: [
                'previousRoundsSummary',
                'lastInterruptReason',
                'stuckComponentOrNode',
                'nextShiftChecklist',
                'riskLevel',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const mapped = getUpstreamErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Endpoint 2: AI Interrupt Reason Normalization for Shopfloor Mobile Form
  app.post('/api/ai/normalize-interrupt', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板配置后使用 AI 规范化填报。',
      });
      return;
    }

    const { rawInput, task, categories } = req.body ?? {};
    if (typeof rawInput !== 'string' || rawInput.trim().length < 2) {
      res.status(400).json({ error: '请先输入现场口语描述（不少于2个字）。' });
      return;
    }

    try {
      const prompt = [
        '请把车间一线工人在移动端录入的口语化异常/中断描述，整理成结构化、规范化的 MES 中断上报记录，供主管审批与采购/技术调度直接处理。',
        `当前作业任务上下文：${JSON.stringify(task ?? {})}`,
        `可选中断分类 ID 列表：${JSON.stringify(categories ?? [])}`,
        `工人现场口语输入：「${rawInput.trim()}」`,
        '输出要求：',
        '1. recommendedCategory：必须严格从给定分类 ID 中选出最匹配的一个（material_missing / tech_confirm / equipment_fault / task_transfer）；',
        '2. normalizedDetail：整理为清晰、书面化、可归因的中文中断说明（包含受影响部位、缺失物料/数量或设备问题、当前影响与协调需求，40~90字，保留工人提到的具体数量和零件名）；',
        '3. affectedComponentTags：提取1到4个受影响组件或零件短标签（例如 ["L1试验机座", "底座螺栓×2", "散热风扇"]）；',
        '4. suggestedResumeTime：从 "2小时内"、"今日 17:30"、"明日 09:00"、"待采购通知" 中选择最合理的一项；',
        '5. clarificationNote：一句简短提示，提醒工人核对规格型号或补拍现场照（不超过30字）。',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              '你是新恩智能装备制造现场的 MES 异常台账规范助手。严格保留工人提及的数量和零部件事实，不得臆造未提到的型号参数。',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                recommendedCategory: { type: Type.STRING },
                normalizedDetail: { type: Type.STRING },
                affectedComponentTags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                suggestedResumeTime: { type: Type.STRING },
                clarificationNote: { type: Type.STRING },
              },
              required: [
                'recommendedCategory',
                'normalizedDetail',
                'affectedComponentTags',
                'suggestedResumeTime',
                'clarificationNote',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const mapped = getUpstreamErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  const SUPERVISOR_OR_EXEC_ROLES = new Set([
    'project_lead',
    'production_supervisor',
    'electrical_supervisor',
    'executive',
    'admin',
  ]);

  // Endpoint 3: AI Supervisor Approval Verification & Urging Message Generator (Role-Guarded)
  app.post('/api/ai/approval-assist', async (req, res) => {
    const { actorRoleType, actorName, approval, linkedTask } = req.body ?? {};
    if (typeof actorRoleType !== 'string' || !SUPERVISOR_OR_EXEC_ROLES.has(actorRoleType)) {
      res.status(403).json({
        error: '当前账号为普通员工权限，审批辅助与催办话术仅限主管、项目负责人及管理层使用。',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板配置后使用 AI 审批助手。',
      });
      return;
    }

    if (!approval) {
      res.status(400).json({ error: '缺少待审批单据信息。' });
      return;
    }

    try {
      const prompt = [
        `你是一名非标装备制造车间的主管审批协理助手，当前操作主管：${actorName || '值班主管'}（角色：${actorRoleType}）。`,
        '请基于以下待审批单据与关联工序信息，生成简明核验要点与可直接微信转发的催办/协调话术（严禁编造未提供的单号或实测数值）：',
        JSON.stringify({ approval, linkedTask: linkedTask ?? null }, null, 2),
        '输出要求：',
        '1. reviewRecommendation：只能填 approve / caution / reject_suggested 之一（仅作参考，最终需主管手动点击留痕）；',
        '2. reviewPoints：2到3条核验要点（每条不超过26字，如工时误差、留痕照片数、前置齐套状态）；',
        '3. urgingRecipient：建议的沟通/催办对象（例如“采购与外协调度”或“施工技师 · 李明辉”或“电气调试组”）；',
        '4. urgingMessage：一条礼貌、专业、可直接复制发微信群的催办/确认/整改话术（包含项目号、组件或物料卡点、期望时间节点，50~100字）；',
        '5. nextActionTip：提醒主管下一步点击动作的一句话（不超过25字）。',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              '你是新恩智能MES主管移动端审批协理。输出紧凑、专业，话术可直接复制发送到企业微信/微信工作群。',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reviewRecommendation: { type: Type.STRING },
                reviewPoints: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                urgingRecipient: { type: Type.STRING },
                urgingMessage: { type: Type.STRING },
                nextActionTip: { type: Type.STRING },
              },
              required: [
                'reviewRecommendation',
                'reviewPoints',
                'urgingRecipient',
                'urgingMessage',
                'nextActionTip',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const mapped = getUpstreamErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Endpoint 4: Lightweight Cross-Project Workload & Delivery Risk Forecast (Role-Guarded)
  app.post('/api/ai/workload-forecast', async (req, res) => {
    const { actorRoleType, actorName, scopeLevel, projects, tasks, approvalsCount } =
      req.body ?? {};
    if (typeof actorRoleType !== 'string' || !SUPERVISOR_OR_EXEC_ROLES.has(actorRoleType)) {
      res.status(403).json({
        error: '权限隔离拦截：跨项目人手负荷与交期推演仅对主管、项目负责人及管理层开放。',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板配置后使用 AI 负荷预警。',
      });
      return;
    }

    if (!Array.isArray(projects) || !Array.isArray(tasks)) {
      res.status(400).json({ error: '缺少项目与工序上下文数据。' });
      return;
    }

    try {
      const prompt = [
        `你是一名非标智能装备制造项目的运营排程顾问，当前查看人：${actorName || '负责人'}（视角范围：${scopeLevel || 'global'}，角色：${actorRoleType}）。`,
        '请结合以下权限范围内的项目、在手/挂起/锁定工序清单及待审批单据数，推演未来1周内移动端最值得关注的人手负荷冲突与交期延期风险 TOP 2~3：',
        JSON.stringify({ projects, tasks, approvalsCount }, null, 2),
        '输出要求：',
        '1. overallRisk：填 high / medium / low；',
        '2. headline：一句精炼的全局或管辖工段交付结论（不超过40字）；',
        '3. risks：2到3条最关键的风险项，每项包含：title（简短标题）、involvedPersonOrRole（涉及人员/工种，如“机械装配技师 / 周明远组”）、projectLabel（项目号/组件）、severity（high 或 medium）、suggestion（可执行调配或催料建议，不超过45字）、targetView（"approval" 或 "execution"）；',
        '4. scopeNote：说明本次推演依据的数据权限边界（不超过28字）。',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              '你是新恩智能移动端管理驾驶舱预警助手。严格基于传入的工序状态、定额剩余和挂起中断推导风险，不编造不存在的项目或员工。',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallRisk: { type: Type.STRING },
                headline: { type: Type.STRING },
                risks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      involvedPersonOrRole: { type: Type.STRING },
                      projectLabel: { type: Type.STRING },
                      severity: { type: Type.STRING },
                      suggestion: { type: Type.STRING },
                      targetView: { type: Type.STRING },
                    },
                    required: [
                      'title',
                      'involvedPersonOrRole',
                      'projectLabel',
                      'severity',
                      'suggestion',
                      'targetView',
                    ],
                  },
                },
                scopeNote: { type: Type.STRING },
              },
              required: ['overallRisk', 'headline', 'risks', 'scopeNote'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const mapped = getUpstreamErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Endpoint 5: Worker Timer Completion & Quota Variance Self-Check
  app.post('/api/ai/timer-check', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板配置后使用 AI 完工自检。',
      });
      return;
    }

    const { task, currentSessionHours } = req.body ?? {};
    if (!task) {
      res.status(400).json({ error: '缺少当前计时工序上下文。' });
      return;
    }

    try {
      const prompt = [
        '请为现场准备提交完工双人复核的一线技师做一次快速工时偏差与留痕自检：',
        JSON.stringify({ task, currentSessionHours }, null, 2),
        '输出要求：',
        '1. varianceStatus：对比（已报工+本次预计）与定额工时，填 within_quota / warning_near_quota / over_quota；',
        '2. varianceSummary：简述当前工时消耗与历史中断影响（不超过45字）；',
        '3. photoChecklistTip：结合已拍照片标签与作业要求，提示是否需补拍关键部位（不超过35字）；',
        '4. suggestedCompletionNote：生成一条规范的完工交付自检摘要（35~65字）。',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              '你是新恩智能车间一线报工辅助助手。语气务实简洁，方便工人快速确认后提交双人复核。',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                varianceStatus: { type: Type.STRING },
                varianceSummary: { type: Type.STRING },
                photoChecklistTip: { type: Type.STRING },
                suggestedCompletionNote: { type: Type.STRING },
              },
              required: [
                'varianceStatus',
                'varianceSummary',
                'photoChecklistTip',
                'suggestedCompletionNote',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const mapped = getUpstreamErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Endpoint 6: Pre-Claim SOP Pitfall Tips
  app.post('/api/ai/claim-tips', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '未检测到有效的 GEMINI_API_KEY，请在 Settings > Secrets 面板配置后使用 AI 领工避坑提示。',
      });
      return;
    }

    const { task } = req.body ?? {};
    if (!task) {
      res.status(400).json({ error: '缺少工序详情参数。' });
      return;
    }

    try {
      const prompt = [
        '请根据以下待申领工序的作业要求、SOP步骤和齐套信息，提炼工人领工开工前最容易踩坑的检查要点：',
        JSON.stringify(task, null, 2),
        '输出要求：',
        '1. pitfallTips：2到3条关键工艺/安全/配合避坑要点（每条不超过28字）；',
        '2. toolAndKitCheck：一句开工前工具或前置配合确认提示（不超过32字）。',
      ].join('\n');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: '你是新恩智能车间SOP工艺教练，只输出精炼可执行的现场检查要点。',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                pitfallTips: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                toolAndKitCheck: { type: Type.STRING },
              },
              required: ['pitfallTips', 'toolAndKitCheck'],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const mapped = getUpstreamErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
