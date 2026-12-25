import { useLayoutEffect, useState } from "react";
import { chooseVoice, localVoices, readVoicePreference, resolveVoice } from "../voices";
import { Listen } from "./FieldGuide";

const sample = "Move the knight from g1 to f3. Can you find the pawn on e4?";

export default function VoiceSettings() {
  const [voices, setVoices] = useState(localVoices);
  const [choice, setChoice] = useState(readVoicePreference);
  useLayoutEffect(() => {
    const synth = window.speechSynthesis;
    const refresh = () => setVoices(localVoices());
    const sync = () => setChoice(readVoicePreference());
    synth?.addEventListener?.("voiceschanged", refresh);
    window.addEventListener("storage", sync);
    return () => {
      synth?.removeEventListener?.("voiceschanged", refresh);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const { selected, missing, notice } = resolveVoice(voices, choice.id);
  const first = voices.options[0];
  return <section className="paper section-gap" aria-labelledby="voice-heading">
    <h2 id="voice-heading">Listen voice</h2>
    <p className="lede">Choose a voice for all explorers in this browser. Only English voices available on this device are listed. Backups don’t include this choice.</p>
    <div className="settings-form">
      <label htmlFor="listen-voice">Offline English voice</label>
      <select id="listen-voice" value={choice.id} aria-describedby="voice-status" onChange={e => setChoice(chooseVoice(e.target.value))}>
        <option value="">Automatic{first && `: ${first.label}`}</option>
        {missing && <option value={choice.id} disabled>Chosen voice unavailable</option>}
        {voices.options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
    </div>
    <p id="voice-status" role="status">{choice.notice} {notice} {!selected && "You can still read the words on screen."}</p>
    <p className="lede">{sample}</p>
    {selected && <Listen key={`${choice.id}:${selected.id}`} label="Preview voice" text={sample} interruptKey={0} />}
    <p className="lede">For more options, look for English voice downloads in your device’s speech settings. If offered, try an enhanced offline voice, then reopen Squarelark. Not every browser offers every installed voice.</p>
  </section>;
}
