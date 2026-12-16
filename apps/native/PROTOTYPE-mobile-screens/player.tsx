// PROTOTYPE — throwaway. One shared expo-audio player for the whole app.
// Every Lesson plays the same real voiced tdd Lesson (eleven_v4, ~66 s): the UI is the question.
// Audio is "generated on demand per Lesson, on first play": the first play of each Lesson shows a
// simulated PREPARE_MS "Preparing audio" state; later plays start at once (cached by content hash).
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { createContext, type PropsWithChildren, use, useEffect, useRef, useState } from "react";

import { lessonById, nextLesson, tdd } from "./course-data";

const PREPARE_MS = 3500;
const RATES = [1, 1.25, 1.5, 1.75, 2, 0.75];

type Player = {
  lessonId: string | null;
  preparing: boolean;
  playing: boolean;
  currentTime: number;
  duration: number;
  rate: number;
  autoAdvance: boolean;
  play: (lessonId: string, opts?: { autoAdvance?: boolean }) => void;
  toggle: () => void;
  seekBy: (s: number) => void;
  seekTo: (s: number) => void;
  cycleRate: () => void;
  stop: () => void;
};

const Ctx = createContext<Player | null>(null);
export const usePlayer = () => use(Ctx)!;

export function PlayerProvider({ children }: PropsWithChildren) {
  const player = useAudioPlayer(require("./data/tdd-lesson.mp3"), { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [rate, setRate] = useState(1);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const prepared = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setAudioModeAsync({ shouldPlayInBackground: true, playsInSilentMode: true, interruptionMode: "doNotMix" });
  }, []);

  const start = (id: string) => {
    const { lesson, module } = lessonById(id);
    player.setActiveForLockScreen(
      true,
      { title: lesson.title, artist: "Skillcast", albumTitle: `${tdd.title} · ${module.title}` },
      { showSeekBackward: true, showSeekForward: true },
    );
    player.play();
  };

  const play: Player["play"] = (id, opts) => {
    setAutoAdvance(!!opts?.autoAdvance);
    if (id === lessonId && !preparing) {
      finishedFor.current = null;
      if (!status.playing) player.play();
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    player.pause();
    player.seekTo(0);
    finishedFor.current = null;
    setLessonId(id);
    if (prepared.current.has(id)) {
      setPreparing(false);
      start(id);
    } else {
      setPreparing(true);
      timer.current = setTimeout(() => {
        prepared.current.add(id);
        setPreparing(false);
        start(id);
      }, PREPARE_MS);
    }
  };

  // Finished = didJustFinish, or the clock reaching the end (a seek onto the end doesn't always
  // fire didJustFinish on iOS). Handled once per Lesson play.
  const finishedFor = useRef<string | null>(null);
  const atEnd = status.duration > 0 && status.currentTime >= status.duration - 0.3;
  useEffect(() => {
    if (!lessonId || preparing || finishedFor.current === lessonId) return;
    if (!(status.didJustFinish || atEnd)) return;
    finishedFor.current = lessonId;
    const next = autoAdvance ? nextLesson(lessonId) : undefined;
    if (next) play(next.lesson.id, { autoAdvance: true });
    else {
      player.pause();
      player.seekTo(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.didJustFinish, atEnd]);

  const value: Player = {
    lessonId,
    preparing,
    playing: status.playing,
    currentTime: status.currentTime,
    duration: status.duration || 66,
    rate,
    autoAdvance,
    play,
    toggle: () => (status.playing ? player.pause() : player.play()),
    seekBy: (s) => player.seekTo(Math.max(0, Math.min(status.duration - 0.2, status.currentTime + s))),
    seekTo: (s) => player.seekTo(s),
    cycleRate: () => {
      const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
      player.setPlaybackRate(r, "high");
      setRate(r);
    },
    stop: () => {
      if (timer.current) clearTimeout(timer.current);
      player.pause();
      player.setActiveForLockScreen(false);
      setPreparing(false);
      setLessonId(null);
    },
  };
  return <Ctx value={value}>{children}</Ctx>;
}
