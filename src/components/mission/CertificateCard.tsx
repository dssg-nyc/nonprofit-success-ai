import { useEffect, useRef, useState } from 'react';
import { drawCertificate, loadSignature, loadSunArt } from '../../lib/certificate';
import { certificateFileName, certificateImpact, certificateName, certificateStatement } from '../../lib/mission';

interface Props {
  nonprofit: string;
  effort?: string | null;
  completedOn: Date;
  certificateId?: string;
  defaultName: string;
  preview: boolean;
}

/** The finished certificate: the volunteer checks how their name reads, then downloads it. */
export default function CertificateCard({ nonprofit, effort, completedOn, certificateId, defaultName, preview }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(defaultName);
  const [signature, setSignature] = useState<HTMLImageElement | null>(null);
  const [sunArt, setSunArt] = useState<HTMLImageElement | null>(null);
  const [checked, setChecked] = useState(false);
  const volunteer = certificateName(name);

  useEffect(() => {
    let active = true;
    void loadSignature().then((image) => {
      if (!active) return;
      setSignature(image);
      setChecked(true);
    });
    void loadSunArt().then((image) => {
      if (active) setSunArt(image);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const draw = () => {
      if (active && canvas.current) {
        drawCertificate(canvas.current, { volunteer, nonprofit, effort, completedOn, certificateId }, signature, preview, sunArt);
      }
    };
    draw();
    // Canvas does not wait for web fonts; draw again once Orbitron and Inter are in.
    void Promise.all([document.fonts?.load('800 40px Orbitron'), document.fonts?.load('400 40px Inter')]).then(draw, draw);
    return () => {
      active = false;
    };
  }, [volunteer, nonprofit, effort, completedOn, certificateId, signature, preview, sunArt]);

  const download = () => {
    canvas.current?.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = certificateFileName(volunteer);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  };

  return (
    <div className="relative z-10 space-y-3 mt-4">
      <label className="block text-sm font-bold">
        Your name, as it should read
        <input
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 block w-full max-w-md px-4 py-3 text-base rounded-xl border border-slate-200 bg-white text-slate-800"
        />
      </label>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`Certificate: ${volunteer || 'your name'} ${certificateStatement(nonprofit)} ${certificateImpact(effort)}`}
        className="w-full max-w-3xl h-auto rounded-lg"
      />
      {checked && !signature && (
        <p className="text-xs">The signature has not been added yet, so this copy says it is pending.</p>
      )}
      <button type="button" className="mission-btn" onClick={download} disabled={!volunteer}>
        Download certificate
      </button>
    </div>
  );
}
