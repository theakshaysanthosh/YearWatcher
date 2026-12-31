import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Sun, Moon, CornersIn, Monitor } from '@phosphor-icons/react';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist/600.css';
import '@fontsource/geist/700.css';
import Landscape from './Landscape';
import Fireworks from './Fireworks';
import Magnet from './components/Magnet';
import CountUp from './components/CountUp';
import { countdownState, remaining, pad } from './countdown';
import './style.css';

function App() {
  const [now, setNow] = useState(() => new Date());
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('yearwatcher-theme') === 'dark'; } catch { return false; }
  });
  const [saver, setSaver] = useState(false);
  const [showNextYear, setShowNextYear] = useState(false);
  const reducedMotion = useReducedMotion();
  const [notice, setNotice] = useState('');
  const saverOwnFull = useRef(false);

  const state = countdownState(now);
  // Development only preview of the midnight celebration.
  const preview = import.meta.env.DEV && new URLSearchParams(location.search).has('celebrate');
  const celebrating = (state.celebrating || preview) && !showNextYear;
  const currentYear = now.getFullYear();
  const nextYear = currentYear + 1;
  const nextValues = remaining(now);
  const time = now.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false });

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 250);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    try { localStorage.setItem('yearwatcher-theme', dark ? 'dark' : 'light'); } catch { /* Storage is optional. */ }
  }, [dark]);
  useEffect(() => {
    if (!saver || !navigator.wakeLock) return;
    let lock, disposed=false;
    const acquire = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (disposed) await next.release();
        else lock=next;
      } catch { /* The browser may decline a wake lock. */ }
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      disposed=true;
      document.removeEventListener('visibilitychange', acquire);
      lock?.release().catch(() => {});
    };
  }, [saver]);

  async function startSaver() {
    setNotice('');
    saverOwnFull.current=!document.fullscreenElement;
    setSaver(true);
    if (saverOwnFull.current && document.documentElement.requestFullscreen) {
      try { await document.documentElement.requestFullscreen(); }
      catch { saverOwnFull.current=false; setNotice('Fullscreen was blocked. Screensaver mode still works in this tab.'); }
    }
  }
  function stopSaver() {
    setSaver(false);
    if (saverOwnFull.current && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    saverOwnFull.current=false;
  }

  return <div className={'app ' + (dark || celebrating ? 'dark' : 'light') + (saver ? ' saver' : '')}>
    <section className={'stage' + (celebrating ? ' celebrating' : '') + (!showNextYear ? ' arrival' : '')} aria-label="New Year countdown">
      <Landscape dark={dark || celebrating} />
      <div className="stage-wash" />
      {celebrating && !showNextYear && <Fireworks />}
      {!saver && <header className="topbar glass">
        <strong className="wordmark">YearWatcher</strong>
        <div className="local-clock"><span>Local time</span><b>{time}</b></div>
        <div className="theme-switch" role="group" aria-label="Color theme">
          <button className={!dark ? 'selected' : ''} aria-label="Light mode" aria-pressed={!dark} onClick={() => setDark(false)}><Sun size={20} weight={!dark ? 'fill' : 'regular'} /></button>
          <button className={dark ? 'selected' : ''} aria-label="Dark mode" aria-pressed={dark} onClick={() => setDark(true)}><Moon size={20} weight={dark ? 'fill' : 'regular'} /></button>
        </div>
      </header>}
      <main id="countdown" className="hero" tabIndex="-1">
        <AnimatePresence mode="wait" initial={false}>
        <motion.div key={showNextYear ? 'countdown' : 'arrival'} className="hero-content"
          initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reducedMotion ? 0 : -8 }}
          transition={{ duration: reducedMotion ? 0 : 0.35, ease: 'easeInOut' }}>
        {!showNextYear ? <>
          <h1 className="heading-1 celebration-title">{currentYear} is here.</h1>
          <button className="next-year-link" onClick={() => setShowNextYear(true)}>Excited for {nextYear} already?</button>
        </> : <>
          <h1 className="heading-1"><CountUp to={nextYear} from={nextYear} duration={0} trigger="load" /> is right around the corner</h1>
          <div className="countdown-panel glass" role="timer" aria-label={nextValues[0] + ' days, ' + nextValues[1] + ' hours, ' + nextValues[2] + ' minutes, ' + nextValues[3] + ' seconds remaining'} aria-live="off">
            {['Days','Hours','Minutes','Seconds'].map((label, i) => <div className="time-unit" key={label}>
              <span className="time-value" aria-hidden="true">{pad(nextValues[i])}</span>
              <span className="caption-3 unit-label" aria-hidden="true">{label}</span>
            </div>)}
          </div>
        </>}
        </motion.div>
        </AnimatePresence>
        <p className="credit body-3">Made with love by <a href="https://www.instagram.com/theakshaysanthosh" target="_blank" rel="noopener noreferrer">@theakshaysanthosh</a></p>
      </main>
      {!saver ? <div className="stage-bottom">
        <Magnet padding={32} maxOffset={4} magnetStrength={8}>
          <button className="saver-button button-md" onClick={startSaver}><Monitor size={22} weight="duotone" />Start screensaver</button>
        </Magnet>
      </div> : <button className="exit-saver glass button-sm" onClick={stopSaver}><CornersIn size={18}/>Exit screensaver</button>}
      {notice && !saver && <div className="notice glass" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message">Dismiss</button></div>}
    </section>
  </div>;
}
createRoot(document.getElementById('root')).render(<App />);
