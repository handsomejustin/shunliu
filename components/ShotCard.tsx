
import React from 'react';
import { RefreshCw } from 'lucide-react';
import { ShotType, StoryboardShot } from '../types';

interface ShotCardProps {
  shot: StoryboardShot;
  onTypeChange: (type: ShotType) => void;
  onPromptChange: (prompt: string) => void;
  onRefresh: () => void;
}

const ShotCard: React.FC<ShotCardProps> = ({ shot, onTypeChange, onPromptChange, onRefresh }) => {
  return (
    <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4 hover:border-zinc-700 transition-all group shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-6 h-6 rounded-lg bg-zinc-800 text-[11px] font-black text-zinc-400 group-hover:text-indigo-400 transition-colors">
            {shot.id}
          </div>
          <div className="relative">
            <select
              value={shot.type}
              onChange={(e) => onTypeChange(e.target.value as ShotType)}
              className="appearance-none bg-zinc-800 text-[11px] font-bold px-3 py-1.5 rounded-lg focus:outline-none cursor-pointer text-zinc-300 hover:text-white border border-zinc-700 transition-all pr-8"
            >
              {Object.values(ShotType).map((type) => (
                <option key={type} value={type} className="bg-zinc-900">
                  {type}
                </option>
              ))}
            </select>
            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
              <svg width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          </div>
        </div>
        <button
          onClick={onRefresh}
          className="p-2 hover:bg-zinc-800 rounded-xl transition-all text-zinc-500 hover:text-indigo-400 active:rotate-180 duration-500"
          title="刷新此镜头提示词"
        >
          <RefreshCw size={14} />
        </button>
      </div>
      
      <textarea
        value={shot.prompt}
        onChange={(e) => onPromptChange(e.target.value)}
        className="w-full h-24 bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-[12px] leading-relaxed resize-none focus:border-indigo-500/50 outline-none text-zinc-400 transition-all placeholder:text-zinc-800"
        placeholder="输入具体的镜头画面描述..."
      />
    </div>
  );
};

export default ShotCard;
