/**
 * Devnexes AI — AI Pipeline Facade
 * ------------------------------------------------------------------
 * Public entry point used by the React app. All real work happens in the
 * layered services:
 *
 *   aiRouter.js        cross-provider failover (Groq → Gemini → Ollama)
 *   agentOrchestrator  JSON planner + deterministic heuristic fallback
 *   nodeExecutors.js   function-node executors (search, research, code, ...)
 *   responseStyle.js   shared Devnexes response format + source citations
 *   searchProvider.js  Tavily / Wikipedia / DuckDuckGo search chain
 *
 * This file keeps the legacy export names (`listLocalModels`,
 * `generateDynamicAgentPipeline`, `streamGroqChat`, `realTavilySearch`) so the
 * UI and older integrations stay compatible.
 */

import {
  planDynamicExecutionGraph,
  formatConversationHistoryWithIndices,
  getLatestCodeArtifact
} from './agentOrchestrator.js';
import { runNode } from './nodeExecutors.js';
import { streamRouted, getStaticModelCatalog } from './aiRouter.js';
import { hasGroqApiKey } from './providers/groqProvider.js';
import { hasGeminiApiKey } from './providers/geminiProvider.js';
import {
  OLLAMA_MODEL,
  OLLAMA_BASE_URL,
  isOllamaVisionModel,
  listOllamaModels
} from './providers/ollamaProvider.js';
import { webSearch, getSearchStatus } from './searchProvider.js';
import {
  buildDirectChatSystemPrompt,
  buildSynthesisSystemPrompt,
  canonicalizeSources,
  cleanMetaPlanningPreamble,
  dedupeSources,
  detectRequestedBlock,
  normalizeFinalAnswer,
  prepareSourcesForFinal,
  removeSourcesSection,
  stripCodeBlocks
} from './responseStyle.js';
import { truncate } from './textUtils.js';
import { parseDvxBlock } from './uiBlocks.js';
import { DETAILED_SKILLS } from '../skills/index.js';

export { OLLAMA_MODEL, OLLAMA_BASE_URL, cleanMetaPlanningPreamble };

// ── Model catalog ────────────────────────────────────────────────
function localFallbackModel() {
  return {
    id: OLLAMA_MODEL,
    name: `${OLLAMA_MODEL} (Local)`,
    provider: 'ollama',
    vision: isOllamaVisionModel(OLLAMA_MODEL)
  };
}

/** Synchronous catalog shown instantly before the Ollama probe resolves. */
export const AVAILABLE_MODELS = (() => {
  const cloud = getStaticModelCatalog();
  return cloud.length ? cloud : [localFallbackModel()];
})();

/**
 * Full catalog + live provider status. Cloud models come first (preferred),
 * followed by any installed Ollama models. Never includes secrets.
 */
export async function getModelCatalogWithStatus({ signal } = {}) {
  const local = await listOllamaModels({ signal });
  const cloud = getStaticModelCatalog();
  const models = [...cloud, ...local];
  const groq = hasGroqApiKey();
  const gemini = hasGeminiApiKey();
  const search = getSearchStatus().configured;
  const ollama = local.length > 0;
  return {
    models: models.length ? models : [localFallbackModel()],
    status: {
      groq,
      gemini,
      search,
      ollama,
      cloud: groq || gemini,
      available: groq || gemini || ollama
    }
  };
}

/** Compatibility helper: returns the full model catalog. */
export async function listLocalModels({ signal } = {}) {
  const { models } = await getModelCatalogWithStatus({ signal });
  return models;
}

// ── History helpers ──────────────────────────────────────────────
function historyToChatMessages(messagesHistory = []) {
  return messagesHistory.slice(-8).map(message => {
    if (message.role === 'user') {
      return { role: 'user', content: String(message.content || '').slice(0, 3000) };
    }
    const artifact = message.traceData?.steps?.find(s => (s.type === 'code' || s.type === 'artifact') && s.code);
    const text = message.content || message.traceData?.steps?.find(s => s.type === 'response')?.content || '';
    if (artifact) {
      return {
        role: 'assistant',
        content: `${String(text || 'Generated a code artifact.').slice(0, 1400)}\n[Canvas artifact: ${artifact.language || 'code'} — ${artifact.title || 'artifact'}]`
      };
    }
    return text ? { role: 'assistant', content: String(text).slice(0, 3000) } : null;
  }).filter(message => message && message.content.trim());
}

function urlKey(url = '') {
  try {
    const u = new URL(String(url));
    return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/$/, '')}${u.search}`;
  } catch {
    return String(url);
  }
}

/**
 * Turn finished node outputs into ground-truth findings for final synthesis.
 * Search evidence is numbered with the same indexes as the final SOURCES list.
 */
function buildSynthesisFindings(traceSteps = [], finalSources = []) {
  const indexByUrl = new Map(finalSources.map((source, index) => [urlKey(source.url), index + 1]));
  const blocks = [];

  for (const step of traceSteps) {
    if (!step.id || ['response', 'phase', 'thinking'].includes(step.type)) continue;

    if (step.status === 'error') {
      blocks.push(`### ${step.name} (could not be completed)\nThis planned step failed; do not invent its results. If it was essential (for example reading the image), say briefly that it could not be completed.`);
      continue;
    }

    if (step.type === 'search') {
      const lines = (step.results || []).map(result => {
        const num = indexByUrl.get(urlKey(result.url));
        return `- ${num ? `[${num}] ` : ''}${result.title} (${result.domain}): ${truncate(result.snippet || '', 260)}`;
      });
      blocks.push(`### Web Search Evidence — ${step.name}\nQuery: ${step.query || ''}\n${lines.join('\n') || 'No results were returned.'}`);
    } else if (step.type === 'research') {
      blocks.push(`### Research Brief — ${step.name}\nQueries: ${(step.queries || []).join(' | ')}\n${truncate(step.content || '', 3200)}`);
    } else if (step.type === 'code') {
      const lines = String(step.code || '').split('\n').length;
      blocks.push(`### Code Artifact — already generated in Code Canvas\nTitle: ${step.title || step.name}\nLanguage: ${step.language || 'code'}\nLines: ${lines}\n${step.incomplete ? 'NOTE: the artifact hit the output limit and may be incomplete - say so briefly and offer to continue it.\n' : ''}The complete artifact is already visible in the Code Canvas. Do NOT paste the full code in the final answer; summarize what it does, key features, and how to run/customise it.`);
    } else if (step.type === 'cmd') {
      blocks.push(`### Run / Setup Commands — ${step.name}\n${truncate(step.content || '', 1400)}`);
    } else {
      blocks.push(`### ${step.name}\n${truncate(step.content || '', 3000)}`);
    }
  }

  const joined = blocks.join('\n\n');
  return joined.length > 18000 ? truncate(joined, 18000) : joined;
}

// ── Legacy streaming wrapper ─────────────────────────────────────
/**
 * Compatibility wrapper for older call sites that pass an OpenAI-style
 * messages array. Routes through the provider chain (Groq → Gemini → Ollama).
 */
export async function streamGroqChat({
  messages = [],
  model = '',
  provider = 'auto',
  onChunk,
  onError,
  maxTokens,
  signal
}) {
  try {
    const systemMessages = messages.filter(m => m.role === 'system').map(m => m.content).filter(Boolean);
    const conversation = messages.filter(m => m.role !== 'system');
    const last = conversation[conversation.length - 1] || {};
    const history = conversation.slice(0, -1).map(m => ({ role: m.role, content: String(m.content || '') }));
    const image = last.images?.[0] || null;
    const result = await streamRouted({
      systemPrompt: systemMessages.join('\n\n'),
      history,
      userMessage: typeof last.content === 'string' ? last.content : '',
      image,
      provider,
      model,
      maxTokens,
      temperature: 0.3,
      signal,
      onChunk: (delta, fullText, meta) => onChunk?.(delta, fullText, meta)
    });
    return result.text;
  } catch (error) {
    onError?.(error);
    throw error;
  }
}

// ── Web search (compatibility export) ────────────────────────────
export async function realTavilySearch(query, { signal } = {}) {
  return webSearch(query, { signal, maxResults: 6 });
}

// ── Main pipeline ────────────────────────────────────────────────
/**
 * Last-resort formatter: if the user asked for a native widget but the model
 * answered in prose/table, convert that answer into one validated dvx block.
 * Never invents content - it only reshapes what the answer already says.
 */
async function repairRequiredBlock({ answer, requiredBlock, provider, model, signal }) {
  const result = await streamRouted({
    systemPrompt: `You convert an answer into one Devnexes native UI block.
Output ONLY a fenced code block shaped like:
\`\`\`dvx
{ "type": "${requiredBlock}", ... }
\`\`\`
Rules: valid JSON, no comments, no trailing commas; keep every fact, option and number from the answer; never add facts that are not in the answer.`,
    userMessage: `Convert the following answer into a single "${requiredBlock}" dvx block:\n\n${truncate(answer, 6000)}`,
    provider,
    model,
    task: 'text',
    maxTokens: 1800,
    temperature: 0.1,
    signal
  });
  const match = String(result.text || '').match(/```dvx\s*\n([\s\S]*?)```/i);
  if (!match) return '';
  const block = parseDvxBlock(match[1], requiredBlock);
  if (!block) return '';
  return `\`\`\`dvx\n${match[1].trim()}\n\`\`\``;
}
/**
 * DYNAMIC AI NODE-GRAPH PIPELINE
 * Plans a DAG of function nodes with the JSON planner, executes them with
 * cross-provider failover, streams every step into the trace tree, then
 * streams the final answer in the Devnexes response format with citations.
 */
export async function generateDynamicAgentPipeline({
  userPrompt,
  userImage = null,
  model = '',
  provider = 'auto',
  onStepUpdate,
  onChunk,
  onError,
  messagesHistory = [],
  forceWebSearch = false,
  forceCanvasCode = false,
  answerLength = 'balanced',
  memories = [],
  deepThink = false,
  signal
}) {
  const prompt = String(userPrompt || '').trim();

  try {
    // ── STAGE 0: Plan execution graph ──────────────────────────
    const plan = await planDynamicExecutionGraph({
      prompt,
      image: userImage,
      model,
      provider,
      messagesHistory,
      forceWebSearch,
      forceCanvasCode,
      memories,
      deepThink,
      signal
    });

    // ── Clarification: stop and ask the user ───────────────────
    if (plan.needsClarification && plan.clarification && !userImage) {
      const clar = plan.clarification;
      const steps = [
        { id: 'node_clarification', name: 'Interactive Clarification', type: 'clarification', status: 'completed', clarification: clar }
      ];
      onStepUpdate?.(steps);
      return { hasCode: false, needsClarification: true };
    }

    // ── Refusal / cannot perform ───────────────────────────────
    if (plan.cannotPerform && !userImage) {
      const refusalText = plan.cannotPerformReason || 'I cannot perform this task.';
      const steps = [
        { id: 'node_refusal', name: 'Capability Boundary Check', type: 'cannot_perform', status: 'completed', content: refusalText },
        { type: 'response', content: refusalText }
      ];
      onStepUpdate?.(steps);
      onChunk?.(refusalText, refusalText);
      return { hasCode: false };
    }

    const chatHistory = historyToChatMessages(messagesHistory);

    // ── Direct conversation path (no nodes needed) ─────────────
    if (!forceWebSearch && !forceCanvasCode && !userImage && plan.nodes.length === 0) {
      const steps = [{ type: 'response', content: '' }];
      onStepUpdate?.(steps, true);
      const polishDirect = text => stripCodeBlocks(removeSourcesSection(normalizeFinalAnswer(text)));

      const result = await streamRouted({
        systemPrompt: buildDirectChatSystemPrompt({ answerLength, memories, requiredBlock: detectRequestedBlock(prompt) }),
        history: chatHistory,
        userMessage: prompt,
        image: userImage,
        provider,
        model,
        task: userImage ? 'vision' : 'text',
        maxTokens: 3200,
        temperature: 0.5,
        signal,
        onChunk: (_delta, fullText, meta) => {
          steps[0].content = polishDirect(fullText);
          steps[0].provider = meta.provider;
          steps[0].model = meta.model;
          onStepUpdate?.([...steps], true);
          onChunk?.(_delta, steps[0].content);
        }
      });

      steps[0].content = polishDirect(result.text);
      steps[0].provider = result.provider;
      steps[0].model = result.model;
      onStepUpdate?.([...steps], true);
      onChunk?.('', steps[0].content);
      return { hasCode: false, provider: result.provider, model: result.model };
    }

    // ── STAGE 1: Build trace tree ──────────────────────────────
    const traceSteps = [
      {
        id: 'node_thinking_plan',
        name: 'Dynamic Graph Architecture',
        type: 'thinking',
        status: 'completed',
        content: plan.thinkingSummary || (userImage ? 'Image uploaded. Inspecting visual components...' : 'Execution graph planned.'),
        executionPlanSummary: plan.executionPlanSummary || null,
        doneStateCriteria: plan.doneStateCriteria || null,
        phases: plan.phases || [],
        totalPlannedNodes: plan.nodes.length,
        isStreaming: false
      },
      { type: 'response', content: '' }
    ];
    onStepUpdate?.([...traceSteps]);

    const nodeOutputs = {};
    const allSources = [];
    const nodesById = new Map(plan.nodes.map(node => [node.id, node]));
    const chatMessages = historyToChatMessages(messagesHistory);
    const archivedHistory = formatConversationHistoryWithIndices(messagesHistory).slice(-16000);
    let hasCode = false;
    let firstFailure = '';

    // ── STAGE 2: Execute the DAG stage by stage ────────────────
    const stages = Array.from(new Set(plan.nodes.map(node => node.executionStage || 1))).sort((a, b) => a - b);

    const executeNode = async (nodeConfig) => {
      const activeNode = {
        id: nodeConfig.id,
        name: nodeConfig.name,
        type: nodeConfig.type,
        status: 'running',
        task: nodeConfig.task,
        image: nodeConfig.type === 'vision' ? userImage : null,
        inputFrom: nodeConfig.inputFrom || [],
        canParallel: Boolean(nodeConfig.canParallel),
        phaseId: nodeConfig.phaseId || null,
        executionStage: nodeConfig.executionStage || 1,
        canExecute: nodeConfig.canExecute,
        content: '',
        code: '',
        language: nodeConfig.type === 'code' ? (nodeConfig.artifactLanguage || 'html') : undefined,
        title: nodeConfig.artifactTitle || nodeConfig.name,
        query: nodeConfig.searchQuery || null,
        queries: Array.isArray(nodeConfig.researchQueries) ? [...nodeConfig.researchQueries] : [],
        results: [],
        isStreaming: true
      };

      const responseIndex = traceSteps.findIndex(step => step.type === 'response');
      if (responseIndex !== -1) traceSteps.splice(responseIndex, 0, activeNode);
      else traceSteps.push(activeNode);
      onStepUpdate?.([...traceSteps]);

      const dependencies = activeNode.inputFrom
        .filter(depId => nodesById.has(depId))
        .map(depId => ({ id: depId, name: nodesById.get(depId)?.name || depId }));
      const dependencyContext = dependencies
        .map(dep => (nodeOutputs[dep.id] ? `[${dep.name}]\n${nodeOutputs[dep.id]}` : ''))
        .filter(Boolean)
        .join('\n\n');

      try {
        const outcome = await runNode({
          node: nodeConfig,
          step: activeNode,
          emit: () => onStepUpdate?.([...traceSteps]),
          userPrompt: prompt,
          userImage,
          priorOutputs: nodeOutputs,
          dependencies,
          dependencyContext,
          nodesById,
          plan,
          provider,
          model,
          signal,
          skill: null,
          history: chatMessages,
          latestArtifact: getLatestCodeArtifact(messagesHistory)
        });

        activeNode.status = 'completed';
        activeNode.isStreaming = false;
        if (outcome?.hasCode || activeNode.type === 'code') hasCode = true;
        if (Array.isArray(outcome?.sources) && outcome.sources.length) allSources.push(...outcome.sources);
        nodeOutputs[activeNode.id] = activeNode.type === 'code'
          ? (outcome?.output || activeNode.code || '')
          : (outcome?.output ?? activeNode.content ?? '');
      } catch (error) {
        activeNode.status = 'error';
        activeNode.isStreaming = false;
        const message = String(error?.message || error || 'Unknown error');
        activeNode.error = message;
        if (!firstFailure) firstFailure = message;
        if (signal?.aborted || error?.name === 'AbortError') throw error;
        console.warn(`[Pipeline] Node "${activeNode.name}" failed:`, message);
      }
      onStepUpdate?.([...traceSteps]);
    };

    for (const currentStage of stages) {
      if (signal?.aborted) throw signal.reason || new DOMException('Generation stopped', 'AbortError');
      const stagePlannedNodes = plan.nodes.filter(node => (node.executionStage || 1) === currentStage);
      const phaseConfig = (plan.phases || []).find(phase => phase.executionStage === currentStage) || {
        id: `phase_${currentStage}`,
        name: `Execution phase ${currentStage}`,
        objective: ''
      };
      const activePhase = {
        id: `runtime_${phaseConfig.id}`,
        type: 'phase',
        name: phaseConfig.name,
        objective: phaseConfig.objective,
        executionStage: currentStage,
        totalNodes: stagePlannedNodes.length,
        status: 'running'
      };
      const phaseInsertIndex = traceSteps.findIndex(step => step.type === 'response');
      if (phaseInsertIndex !== -1) traceSteps.splice(phaseInsertIndex, 0, activePhase);
      else traceSteps.push(activePhase);
      onStepUpdate?.([...traceSteps]);

      const parallelNodes = stagePlannedNodes.filter(node => node.canParallel && !(node.inputFrom || []).length);
      const serialNodes = stagePlannedNodes.filter(node => !parallelNodes.includes(node));
      await Promise.all(parallelNodes.map(executeNode));
      for (const nodeConfig of serialNodes) {
        if (signal?.aborted) throw signal.reason || new DOMException('Generation stopped', 'AbortError');
        await executeNode(nodeConfig);
      }

      const phaseIndex = traceSteps.findIndex(step => step.id === activePhase.id);
      if (phaseIndex !== -1) traceSteps[phaseIndex].status = 'completed';
      onStepUpdate?.([...traceSteps]);
    }

    // If every planned node failed, surface the error instead of faking an answer.
    const executedNodes = traceSteps.filter(step => step.id && !['thinking', 'phase'].includes(step.type));
    const succeededNodes = executedNodes.filter(step => step.status === 'completed');
    if (executedNodes.length > 0 && succeededNodes.length === 0) {
      throw new Error(firstFailure || 'All planned pipeline steps failed.');
    }

    // ── STAGE 3: Final synthesis response ──────────────────────
    const respNode = traceSteps.find(step => step.type === 'response');
    const finalSources = prepareSourcesForFinal(dedupeSources(allSources), 8);

    // Fast path: one self-contained tool report already is the answer.
    const FAST_ANSWER_TYPES = new Set(['calc', 'weather', 'rates', 'speedtest', 'csv', 'devtool', 'imagegen', 'sandbox', 'favicon']);
    const soleNode = plan.nodes.length === 1 ? plan.nodes[0] : null;
    const soleStep = soleNode ? traceSteps.find(step => step.id === soleNode.id) : null;
    if (soleNode && soleStep?.status === 'completed' && FAST_ANSWER_TYPES.has(soleNode.type) && !finalSources.length) {
      const finalAnswer = normalizeFinalAnswer(soleStep.content || '');
      if (finalAnswer) {
        if (respNode) {
          respNode.status = 'completed';
          respNode.content = finalAnswer;
          respNode.provider = 'local';
          respNode.model = soleNode.type;
        }
        onStepUpdate?.([...traceSteps]);
        onChunk?.('', finalAnswer);
        return { hasCode: false, provider: 'local', model: soleNode.type };
      }
    }

    const findings = buildSynthesisFindings(traceSteps, finalSources);
    const requiredBlock = hasCode ? '' : detectRequestedBlock(prompt);
    const skillPrompt = String(DETAILED_SKILLS[plan.skillId]?.systemPrompt || '').slice(0, 2500);
    const systemPrompt = buildSynthesisSystemPrompt({ skillPrompt, hasCode, sources: finalSources, answerLength, memories, requiredBlock });
    const userMessage = `User request:\n"""\n${truncate(prompt, 6000)}\n"""\n\n${plan.doneStateCriteria ? `SUCCESS CRITERIA (the answer must satisfy this):\n${plan.doneStateCriteria}\n\n` : ''}${findings ? `VERIFIED FINDINGS FROM THE EXECUTION PIPELINE (ground truth — build the answer on these):\n${findings}\n\n` : ''}${archivedHistory ? `EARLIER CONVERSATION (for context only):\n${truncate(archivedHistory, 3000)}\n\n` : ''}Write the final answer now in the Devnexes Response Format.`;

    if (respNode) respNode.status = 'running';
    onStepUpdate?.([...traceSteps]);

    let streamedSeen = 0;
    const result = await streamRouted({
      systemPrompt,
      history: chatMessages,
      userMessage,
      provider,
      model,
      task: 'text',
      maxTokens: 3400,
      temperature: 0.3,
      signal,
      onChunk: (_delta, fullText, meta) => {
        if (!respNode) return;
        respNode.provider = meta.provider;
        respNode.model = meta.model;
        respNode.content = cleanMetaPlanningPreamble(fullText);
        onStepUpdate?.([...traceSteps]);
        onChunk?.(_delta, respNode.content);
        streamedSeen = fullText.length;
      }
    });

    let finalAnswer = canonicalizeSources(normalizeFinalAnswer(result.text), finalSources);
    const generatedImage = traceSteps.find(step => step.type === 'imagegen' && step.imageUrl);
    if (generatedImage && !finalAnswer.includes(generatedImage.imageUrl)) {
      const alt = String(generatedImage.imagePrompt || 'Generated image').replace(/["[\]\n]/g, ' ').slice(0, 160);
      finalAnswer += `\n\n![${alt}](${generatedImage.imageUrl})\n\n[Open full size](${generatedImage.imageUrl})`;
    }

    // Guarantee the requested native widget even when the model answered in prose.
    if (requiredBlock && !/```dvx/i.test(finalAnswer)) {
      try {
        const repaired = await repairRequiredBlock({ answer: finalAnswer, requiredBlock, provider, model, signal });
        if (repaired) {
          const paragraphs = finalAnswer.split(/\n{2,}/).map(part => part.trim()).filter(Boolean);
          const intro = paragraphs.find(part => !/^[#|>]/.test(part) && !part.startsWith('```')) || '';
          finalAnswer = `${intro ? `${intro.slice(0, 300)}\n\n` : ''}${repaired}`;
        }
      } catch (error) {
        if (signal?.aborted || error?.name === 'AbortError') throw error;
        console.warn('[Pipeline] Required block repair failed:', String(error?.message || error).slice(0, 200));
      }
    }
    // Final code policy: chat answers never carry fenced code. Code artifacts
    // live in the Code Canvas (written by Gemini), so Groq can never present code.
    finalAnswer = stripCodeBlocks(finalAnswer);
    if (!finalAnswer.trim()) {
      finalAnswer = hasCode ? 'The code is ready in the Code Canvas.' : 'I could not produce a text answer for this request.';
    }

    if (respNode) {
      respNode.status = 'completed';
      respNode.content = finalAnswer;
      respNode.provider = result.provider;
      respNode.model = result.model;
    }
    onStepUpdate?.([...traceSteps]);
    if (finalAnswer.length !== streamedSeen) onChunk?.('', finalAnswer);

    return { hasCode, provider: result.provider, model: result.model };
  } catch (error) {
    onError?.(error);
    throw error;
  }
}
