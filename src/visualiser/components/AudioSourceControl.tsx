import { Music, Upload, X } from "lucide-react";
import { useRef, type RefObject } from "react";

export const AudioSourceControl = ({
  audioElementRef,
  audioError,
  audioFileName,
  audioUrl,
  onAudioPlaybackStart,
  onClearAudioFile,
  onSelectAudioFile,
}: {
  audioElementRef: RefObject<HTMLAudioElement | null>;
  audioError: string | null;
  audioFileName: string | null;
  audioUrl: string | null;
  onAudioPlaybackStart: () => void;
  onClearAudioFile: () => void;
  onSelectAudioFile: (file: File) => void;
}) => {
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <section className="control-group">
      <h2>Audio</h2>
      <div className="audio-source-actions">
        <button
          className="audio-source-button"
          type="button"
          onClick={() => audioInputRef.current?.click()}
        >
          <Upload size={16} />
          <span>Clip</span>
        </button>
        {audioUrl ? (
          <button
            aria-label="Clear audio clip"
            className="icon-button"
            type="button"
            onClick={onClearAudioFile}
          >
            <X size={18} />
          </button>
        ) : null}
      </div>
      <input
        ref={audioInputRef}
        accept="audio/*"
        className="visually-hidden"
        type="file"
        onChange={(event) => {
          const file = event.target.files?.[0];

          if (file) {
            onSelectAudioFile(file);
          }

          event.target.value = "";
        }}
      />
      <div className="audio-source-name">
        <Music size={16} />
        <span>{audioFileName ?? "No clip loaded"}</span>
      </div>
      {audioUrl ? (
        <audio
          ref={audioElementRef}
          className="audio-player"
          controls
          src={audioUrl}
          onPlay={() => void onAudioPlaybackStart()}
        />
      ) : null}
      {audioError ? <p className="audio-error">{audioError}</p> : null}
    </section>
  );
};
