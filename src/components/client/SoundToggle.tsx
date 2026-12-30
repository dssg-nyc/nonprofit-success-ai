import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { setSoundEnabled, soundEnabled } from './sound';

/** Mute / unmute journey sounds. Sound is on by default (#90). Sits on the neon hero (#91). */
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
      className="inline-flex items-center gap-2 min-h-11 px-3 shrink-0 whitespace-nowrap rounded-xl bg-white/10 border border-white/30 text-xs font-bold text-white hover:border-neon-sand"
    >
      {on ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
      {on ? 'Sound on' : 'Sound off'}
    </button>
  );
}
