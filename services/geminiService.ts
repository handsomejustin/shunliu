
import { GoogleGenAI, Type } from "@google/genai";
import { ShotType } from "../types";

const API_KEY = process.env.API_KEY || '';

export const getAI = () => new GoogleGenAI({ apiKey: API_KEY });

/**
 * 分析场景图和角色图。
 * 强制要求 AI 根据物理镜头规格生成描述，并生成对应的运镜词。
 */
export async function analyzeScene(sceneImage: string | null, charImage: string | null) {
  const ai = getAI();
  const parts: any[] = [];
  
  if (sceneImage) {
    parts.push({ inlineData: { data: sceneImage.split(',')[1], mimeType: 'image/png' } });
  }
  if (charImage) {
    parts.push({ inlineData: { data: charImage.split(',')[1], mimeType: 'image/png' } });
  }
  
  const prompt = `
    作为电影摄影大师，请深度分析这两张图。
    1. 提取“核心风格指南”：包含具体的摄影质感、光影、色彩。
    2. 提取“人物一致性特征”：确保所有角色的外貌在 9 个分镜中锁死。
    3. 生成 9 个分镜。每个分镜必须包含：
       - type: 必须严格符合描述的构图。
       - prompt: 必须从该镜头规格出发描述画面（例如：全景必须描述全身和环境，特写必须描述面部细节）。
       - motionPrompt: 针对视频生成的运镜描述（如：镜头缓慢推近、平移、摇摄等）。

    镜头规格红线（必须严格执行）：
    - 全景/远景：必须看到角色全身及大量背景，人物在画面中占比适中。
    - 特写：镜头锁死在头部/肩部，严禁出现全身。
    - 航拍/顶拍：垂直俯视视角，人物在画面中心，像地图一样。
    - 仰拍/俯拍：必须有明显的斜视角度感。

    输出格式为 JSON。
  `;
  
  parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: { parts },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          basePrompt: { type: Type.STRING },
          styleGuide: { type: Type.STRING },
          shots: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, description: "从 ShotType 枚举中选择最匹配的中文名称" },
                prompt: { type: Type.STRING, description: "符合镜头规格的详细中文描述" },
                motionPrompt: { type: Type.STRING, description: "对应的中文运镜建议（如：镜头从左向右平移，逐渐对焦到面部）" }
              },
              required: ['type', 'prompt', 'motionPrompt']
            }
          }
        },
        required: ['basePrompt', 'styleGuide', 'shots']
      }
    }
  });

  return JSON.parse(response.text || '{}');
}

/**
 * 生成分镜图像。
 * 显式注入构图指令，强制模型遵守 ShotType 的物理限制。
 */
export async function generateShotImage(shot: { type: string, prompt: string }, styleGuide: string, sceneImage: string | null, charImage: string | null) {
  const ai = getAI();
  
  // 构建强化构图指令
  const compositionInstruction = `
    STRICT COMPOSITION RULE: This is a ${shot.type}. 
    - If ${shot.type} is "全景" or "远景", show FULL BODY of characters and wide background.
    - If ${shot.type} is "特写" or "大特写", show ONLY FACE/HEAD, extremely close.
    - If ${shot.type} is "航拍/顶拍", use TOP-DOWN VERTICAL BIRD'S EYE VIEW.
    - If ${shot.type} is "仰拍", camera is LOW looking UP.
  `;

  const combinedPrompt = `
    ${compositionInstruction}
    VISUAL STYLE: ${styleGuide}. 
    MEDIUM: Photorealistic cinematic film shot. NO ILLUSTRATION. NO COMIC.
    SCENE CONTENT: ${shot.prompt}.
    CHARACTER CONSISTENCY: Maintain exact same facial features, hair, and clothing as reference.
    QUALITY: 8k, realistic lighting, movie still.
  `;
  
  const parts: any[] = [];
  if (sceneImage) parts.push({ inlineData: { data: sceneImage.split(',')[1], mimeType: 'image/png' } });
  if (charImage) parts.push({ inlineData: { data: charImage.split(',')[1], mimeType: 'image/png' } });
  parts.push({ text: combinedPrompt });

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: { parts },
    config: {
      imageConfig: {
        aspectRatio: "16:9"
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  
  throw new Error("图像生成失败");
}

export async function refreshShotPrompt(basePrompt: string, shotType: string) {
  const ai = getAI();
  const prompt = `基于场景“${basePrompt}”，请写一段符合“${shotType}”规格的中文镜头描述和对应的视频运镜建议。输出 JSON：{ "prompt": "...", "motionPrompt": "..." }`;
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
    config: { responseMimeType: "application/json" }
  });
  return JSON.parse(response.text || '{}');
}
