import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { setSoundEnabled, soundEnabled } from './sound';

/** Mute / unmute journey sounds. Sound is on by default (#90). */
export default function SoundToggle() {
  const [on, setOn] = useState(soundEnabled);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        setSoundEnabled(!on);
        setOn(!on);
      }}
      className="inline-flex items-center gap-2 min-h-11 px-3 rounded-xl bg-white/80 backdrop-blur border border-slate-200 text-xs font-bold text-slate-600 hover:border-dssg-blue"
    >
      {on ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
      {on ? 'Sound on' : 'Sound off'}
    </button>
  );
}
