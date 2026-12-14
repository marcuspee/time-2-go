import { useState } from 'preact/hooks';
import { Checklist } from './components/Checklist';
import { History } from './components/History';
import { ProgressBar } from './components/ProgressBar';
import { PrintLog, ShareSheet } from './components/ShareSheet';
import { SettingsView } from './components/Settings';
import { StatTiles } from './components/StatTiles';
import { TimerButton } from './components/TimerButton';
import { useDriveTime, useNow, useWakeLock } from './hooks';
import { stats } from './logic/contractions';
import { timeToGo } from './logic/timeToGo';
import { useStore } from './store';

type Tab = 'timer' | 'checklist' | 'settings';

export function App() {
  const state = useStore();
  const now = useNow();
  const [tab, setTab] = useState<Tab>('timer');
  const [sharing, setSharing] = useState(false);
  const { settings, contractions, activeStart, checklist } = state;

  const drive = useDriveTime(settings.hospital, settings.tomtomKey);
  useWakeLock(activeStart != null || settings.keepAwake);

  const driveMin = drive.eta ? drive.eta.seconds / 60 : null;
  const st = stats(contractions, now);
  const ttg = timeToGo(contractions, now, settings, driveMin);
  const left = checklist.filter((i) => !i.done).length;

  return (
    <>
      <div class="screen">
        <ProgressBar ttg={ttg} settings={settings} compact={tab !== 'timer'} />
        <main>
          {tab === 'timer' && (
            <div class="timer-tab">
              <TimerButton activeStart={activeStart} now={now} last={st.last} />
              <StatTiles st={st} now={now} drive={drive} hospital={settings.hospital} active={activeStart != null}
                onSetup={() => setTab('settings')} />
              <button class="btn wide" onClick={() => setSharing(true)} disabled={!contractions.length}>
                Export data
              </button>
              <History contractions={contractions} />
            </div>
          )}
          {tab === 'checklist' && <Checklist items={checklist} />}
          {tab === 'settings' && <SettingsView settings={settings} drive={drive} />}
        </main>
        <nav>
          <button class={tab === 'timer' ? 'on' : ''} onClick={() => setTab('timer')}>Timer</button>
          <button class={tab === 'checklist' ? 'on' : ''} onClick={() => setTab('checklist')}>
            Checklist{left > 0 && <span class="badge">{left}</span>}
          </button>
          <button class={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}>Settings</button>
        </nav>
        {sharing && <ShareSheet contractions={contractions} now={now} onClose={() => setSharing(false)} />}
      </div>
      <PrintLog contractions={contractions} now={now} />
    </>
  );
}
