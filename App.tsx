
import React, { useState, useRef } from 'react';
import { Upload, Sparkles, LayoutGrid, Image as ImageIcon, Loader2, Play, UserCircle, Map, Video, Download, Archive } from 'lucide-react';
import JSZip from 'jszip';
import ShotCard from './components/ShotCard';
import { ShotType, StoryboardShot, GenerationState } from './types';
import { analyzeScene, refreshShotPrompt, generateShotImage } from './services/geminiService';

const App: React.FC = () => {
  const [state, setState] = useState<GenerationState>({
    isAnalyzing: false,
    isGeneratingAll: false,
    basePrompt: '',
    styleGuide: '',
    referenceImage: null,
    characterImage: null,
    shots: Array.from({ length: 9 }, (_, i) => ({
      id: i + 1,
      type: ShotType.CLOSE_UP,
      prompt: '',
      motionPrompt: '',
      isGenerating: false,
    })),
  });

  const [isZipping, setIsZipping] = useState(false);
  const sceneInputRef = useRef<HTMLInputElement>(null);
  const charInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'scene' | 'char') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      const newState = { ...state };
      if (type === 'scene') newState.referenceImage = base64;
      else newState.characterImage = base64;
      
      setState({ ...newState, isAnalyzing: true });

      try {
        const analysis = await analyzeScene(newState.referenceImage, newState.characterImage);
        setState(prev => ({
          ...prev,
          basePrompt: analysis.basePrompt,
          styleGuide: analysis.styleGuide,
          isAnalyzing: false,
          shots: prev.shots.map((shot, idx) => ({
            ...shot,
            type: (analysis.shots[idx]?.type as ShotType) || shot.type,
            prompt: analysis.shots[idx]?.prompt || '',
            motionPrompt: analysis.shots[idx]?.motionPrompt || '',
          })),
        }));
      } catch (err) {
        console.error("分析失败:", err);
        setState(prev => ({ ...prev, isAnalyzing: false }));
      }
    };
    reader.readAsDataURL(file);
  };

  const updateShot = (id: number, updates: Partial<StoryboardShot>) => {
    setState(prev => ({
      ...prev,
      shots: prev.shots.map(s => s.id === id ? { ...s, ...updates } : s)
    }));
  };

  const handleRefreshShot = async (id: number) => {
    const shot = state.shots.find(s => s.id === id);
    if (!shot || !state.basePrompt) return;

    try {
      const result = await refreshShotPrompt(state.basePrompt, shot.type);
      updateShot(id, { prompt: result.prompt, motionPrompt: result.motionPrompt });
    } catch (err) {
      console.error("刷新失败:", err);
    }
  };

  const generateAll = async () => {
    if (state.isGeneratingAll) return;
    setState(prev => ({ ...prev, isGeneratingAll: true }));

    const generationPromises = state.shots.map(async (shot) => {
      updateShot(shot.id, { isGenerating: true });
      try {
        const url = await generateShotImage(
          { type: shot.type, prompt: shot.prompt }, 
          state.styleGuide || state.basePrompt, 
          state.referenceImage, 
          state.characterImage
        );
        updateShot(shot.id, { isGenerating: false, resultUrl: url });
      } catch (err) {
        console.error(`分镜 ${shot.id} 生成失败:`, err);
        updateShot(shot.id, { isGenerating: false });
      }
    });

    await Promise.allSettled(generationPromises);
    setState(prev => ({ ...prev, isGeneratingAll: false }));
  };

  const downloadSingle = (shot: StoryboardShot) => {
    if (!shot.resultUrl) return;
    const link = document.createElement('a');
    link.href = shot.resultUrl;
    link.download = `shot_${shot.id}_${shot.type}.png`;
    link.click();
  };

  const downloadAllAsZip = async () => {
    const readyShots = state.shots.filter(s => s.resultUrl);
    if (readyShots.length === 0) return;

    setIsZipping(true);
    try {
      const zip = new JSZip();
      readyShots.forEach((shot) => {
        // Remove the data:image/png;base64, prefix
        const base64Content = shot.resultUrl!.split(',')[1];
        zip.file(`shot_${shot.id}_${shot.type}.png`, base64Content, { base64: true });
      });

      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const link = document.createElement('a');
      link.href = url;
      link.download = `storyboard_all_shots.zip`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("打包下载失败:", err);
    } finally {
      setIsZipping(false);
    }
  };

  const hasGeneratedImages = state.shots.some(s => s.resultUrl);

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-zinc-100 font-sans">
      <header className="flex items-center justify-between px-6 py-4 border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-xl shadow-lg shadow-indigo-600/20">
            <LayoutGrid size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight">瞬流 AI 分镜助手 PRO</h1>
            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest opacity-80">Director's Cut v4.0</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {hasGeneratedImages && (
            <button 
              onClick={downloadAllAsZip}
              disabled={isZipping}
              className="flex items-center gap-2 px-4 py-2.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-full text-xs font-bold transition-all disabled:opacity-50"
            >
              {isZipping ? <Loader2 size={16} className="animate-spin" /> : <Archive size={16} />}
              一键打包下载 (ZIP)
            </button>
          )}
          <button 
            disabled={!state.basePrompt || state.isGeneratingAll}
            onClick={generateAll}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-600 rounded-full text-xs font-bold transition-all shadow-xl shadow-indigo-600/20 hover:scale-105 active:scale-95"
          >
            {state.isGeneratingAll ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} fill="currentColor" />}
            一键生成全部分镜
          </button>
        </div>
      </header>

      <main className="flex flex-1 overflow-hidden">
        <div className="w-[460px] border-r border-zinc-900 overflow-y-auto bg-zinc-950 p-6 space-y-8 scroll-smooth">
          <section className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                <Map size={12} /> 风格/环境参考
              </label>
              <div 
                onClick={() => sceneInputRef.current?.click()}
                className={`relative aspect-square rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden ${
                  state.referenceImage ? 'border-zinc-800' : 'border-zinc-800 hover:border-indigo-500/50 bg-zinc-900/30'
                }`}
              >
                <input type="file" className="hidden" ref={sceneInputRef} onChange={(e) => handleFileUpload(e, 'scene')} accept="image/*" />
                {state.referenceImage ? <img src={state.referenceImage} className="w-full h-full object-cover" alt="Scene" /> : <Upload size={20} className="text-zinc-600" />}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <UserCircle size={12} /> 核心人物参考
              </label>
              <div 
                onClick={() => charInputRef.current?.click()}
                className={`relative aspect-square rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden ${
                  state.characterImage ? 'border-zinc-800' : 'border-zinc-800 hover:border-indigo-500/50 bg-zinc-900/30'
                }`}
              >
                <input type="file" className="hidden" ref={charInputRef} onChange={(e) => handleFileUpload(e, 'char')} accept="image/*" />
                {state.characterImage ? <img src={state.characterImage} className="w-full h-full object-cover" alt="Character" /> : <UserCircle size={24} className="text-zinc-700" />}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-[11px] font-black text-zinc-400 uppercase tracking-widest">
              <Sparkles size={14} className="text-indigo-400" /> 场景基础描述
            </h3>
            <textarea
              value={state.basePrompt}
              onChange={(e) => setState(prev => ({ ...prev, basePrompt: e.target.value }))}
              className="w-full h-32 bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-[13px] leading-relaxed resize-none focus:border-indigo-500/50 outline-none text-zinc-300 transition-all"
            />
          </section>

          <section className="space-y-4">
            <h3 className="flex items-center gap-2 text-[11px] font-black text-zinc-400 uppercase tracking-widest">
              <LayoutGrid size={14} className="text-indigo-400" /> 分镜头参数设定
            </h3>
            <div className="grid grid-cols-1 gap-4">
              {state.shots.map((shot) => (
                <ShotCard
                  key={shot.id}
                  shot={shot}
                  onTypeChange={(type) => updateShot(shot.id, { type })}
                  onPromptChange={(prompt) => updateShot(shot.id, { prompt })}
                  onRefresh={() => handleRefreshShot(shot.id)}
                />
              ))}
            </div>
          </section>
        </div>

        <div className="flex-1 bg-[#09090b] overflow-y-auto p-10 scroll-smooth">
          {(!state.referenceImage && !state.characterImage) && !state.isGeneratingAll && !hasGeneratedImages ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="w-24 h-24 bg-zinc-900/50 rounded-[2.5rem] flex items-center justify-center mb-8 border border-zinc-800/50">
                <ImageIcon size={40} className="text-zinc-700" />
              </div>
              <h2 className="text-xl font-bold mb-3 tracking-tight">运镜与规格强化系统</h2>
              <p className="text-sm text-zinc-500 leading-relaxed font-medium">
                系统现已强化物理镜头规格。特写将严格锁定面部，远景将严格展示全身。同时自动生成视频运镜词。生成后可单独或一键打包下载原图。
              </p>
            </div>
          ) : (
            <div className="max-w-6xl mx-auto space-y-12 pb-20">
              <div className="flex items-center justify-between border-b border-zinc-900 pb-6">
                <div>
                  <h2 className="text-2xl font-black tracking-tighter">多机位一致性预览</h2>
                  <p className="text-xs text-zinc-500 mt-1 font-bold uppercase">Physical Shot Lock & Motion Prompt Engine</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                {state.shots.map((shot) => (
                  <div key={shot.id} className="group flex flex-col">
                    <div className="aspect-video bg-zinc-900 rounded-2xl border border-zinc-800/50 overflow-hidden shadow-2xl relative transition-transform duration-500 hover:scale-[1.02]">
                      {shot.resultUrl ? (
                        <>
                          <img src={shot.resultUrl} className="w-full h-full object-cover" alt={`Shot ${shot.id}`} />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                            <button 
                              onClick={(e) => { e.stopPropagation(); downloadSingle(shot); }}
                              className="pointer-events-auto bg-white/20 hover:bg-white/30 backdrop-blur-md p-3 rounded-full text-white transition-all transform hover:scale-110 active:scale-90"
                              title="下载原图"
                            >
                              <Download size={20} />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          {shot.isGenerating ? <Loader2 size={32} className="text-indigo-500 animate-spin" /> : <span className="text-zinc-700 text-lg font-black">{shot.id}</span>}
                        </div>
                      )}
                      <div className="absolute top-4 left-4 flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-white/10 text-[10px] font-black text-white">CAM {shot.id}</span>
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-600/80 backdrop-blur-md border border-indigo-400/30 text-[10px] font-black text-white">{shot.type}</span>
                      </div>
                    </div>
                    
                    <div className="mt-4 space-y-3">
                      <div>
                        <div className="flex items-center gap-1.5 mb-1">
                          <ImageIcon size={12} className="text-zinc-500" />
                          <span className="text-[10px] font-black text-zinc-400 uppercase tracking-tighter">分镜内容描述</span>
                        </div>
                        <p className="text-[12px] text-zinc-400 leading-relaxed font-medium bg-zinc-900/30 p-2 rounded-lg border border-zinc-800/50">
                          {shot.prompt || '等待生成...'}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-zinc-900">
                        <div className="flex items-center gap-1.5 mb-1">
                          <Video size={12} className="text-emerald-500" />
                          <span className="text-[10px] font-black text-emerald-500 uppercase tracking-tighter">视频运镜参考 (MOTION PROMPT)</span>
                        </div>
                        <p className="text-[11px] text-emerald-400/80 leading-relaxed italic font-medium bg-emerald-500/5 p-2 rounded-lg border border-emerald-500/10">
                          {shot.motionPrompt || '等待分析...'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
