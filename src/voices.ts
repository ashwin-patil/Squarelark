const preferenceKey = "squarelark.listen.voice";
let temporaryChoice: string | undefined;

export function readVoicePreference() {
  if (temporaryChoice !== undefined) return { id: temporaryChoice, notice: "Voice choice not saved. It applies only until reload." };
  try {
    return { id: window.localStorage.getItem(preferenceKey) ?? "", notice: "" };
  } catch {
    return { id: "", notice: "Can’t read the saved voice. Using Automatic." };
  }
}

export function chooseVoice(id: string) {
  try {
    if (id) window.localStorage.setItem(preferenceKey, id);
    else window.localStorage.removeItem(preferenceKey);
    temporaryChoice = undefined;
  } catch {
    temporaryChoice = id;
  }
  return readVoicePreference();
}

export function localVoices() {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    return { options: [], notice: "Audio isn’t available here." };
  }
  try {
    const voices = window.speechSynthesis.getVoices()
      .filter(voice => voice.localService === true && /^en(?:[-_]|$)/i.test(voice.lang));
    const options = voices.map(voice => ({
      id: JSON.stringify([voice.voiceURI, voice.name, voice.lang]),
      label: `${voice.name || "English voice"} (${voice.lang})`,
      voice,
    }));
    return { options, notice: options.length ? "" : "No local English voice is available." };
  } catch {
    return { options: [], notice: "Couldn’t check the voices on this device." };
  }
}

export function resolveVoice({ options, notice }: ReturnType<typeof localVoices>, id: string) {
  const preferred = options.find(option => option.id === id);
  const missing = !!id && !preferred;
  return {
    selected: preferred ?? options[0],
    missing,
    notice: notice || (missing ? "Chosen voice unavailable. Using Automatic." : ""),
  };
}
