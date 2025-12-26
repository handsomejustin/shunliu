
export enum ShotType {
  CLOSE_UP = '特写',
  EXTREME_CLOSE_UP = '大特写',
  MEDIUM_SHOT = '中景',
  FULL_SHOT = '全景',
  WIDE_SHOT = '远景',
  LOW_ANGLE = '仰拍',
  HIGH_ANGLE = '俯拍',
  OVERHEAD = '航拍/顶拍',
  DUTCH_ANGLE = '倾斜镜头'
}

export interface StoryboardShot {
  id: number;
  type: ShotType;
  prompt: string;
  motionPrompt?: string; // 运镜/视频动态提示词
  isGenerating: boolean;
  resultUrl?: string;
}

export interface GenerationState {
  isAnalyzing: boolean;
  isGeneratingAll: boolean;
  basePrompt: string;
  styleGuide: string;
  referenceImage: string | null;  // 场景图
  characterImage: string | null;  // 人物图
  shots: StoryboardShot[];
}
