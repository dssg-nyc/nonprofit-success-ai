import { useEffect, useRef } from 'react';

interface Grecaptcha {
  render?: (el: HTMLElement, options: Record<string, unknown>) => void;
}

/** Google's "I'm not a robot" box, loaded only when a form that needs it is on screen. */
export default function Recaptcha({ siteKey, onAnswer }: { siteKey: string; onAnswer: (response: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const callback = useRef(onAnswer);
  callback.current = onAnswer;

  useEffect(() => {
    const el = host.current;
    const w = window as unknown as { grecaptcha?: Grecaptcha };
    if (!el) return;
    if (!document.querySelector('script[data-recaptcha]')) {
      const script = document.createElement('script');
      script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
      script.async = true;
      script.dataset.recaptcha = '';
      document.head.append(script);
    }
    const draw = () => {
      if (!w.grecaptcha?.render) return false;
      if (!el.hasChildNodes()) {
        w.grecaptcha.render(el.appendChild(document.createElement('div')), {
          sitekey: siteKey,
          theme: 'dark',
          callback: (response: string) => callback.current(response),
          'expired-callback': () => callback.current(''),
        });
      }
      return true;
    };
    if (draw()) return;
    const timer = window.setInterval(() => draw() && window.clearInterval(timer), 200);
    return () => window.clearInterval(timer);
  }, [siteKey]);

  return <div ref={host} className="min-h-[78px]" />;
}
