import React, { useRef, useState } from "react";
import {
  FileUp,
  Link2,
  Loader2,
  Play,
  Sparkles,
  UserSearch,
  BookOpen,
} from "lucide-react";
import type { ChessComUserGame } from "@shared/chess";
import { SAMPLE_TRAINING_PGN } from "@/lib/pgnUtils";

interface ImportPanelProps {
  pgnInput: string;
  onPgnInputChange: (val: string) => void;
  onLoadAndAnalyze: (pgn: string, autoAnalyze?: boolean) => void;
  isAnalyzing: boolean;
}

export function ImportPanel({
  pgnInput,
  onPgnInputChange,
  onLoadAndAnalyze,
  isAnalyzing,
}: ImportPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [userGames, setUserGames] = useState<ChessComUserGame[]>([]);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [loadingUser, setLoadingUser] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setErrorMsg(null);
    setLoadingUrl(true);
    try {
      const res = await fetch("/api/import/url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      const data = (await res.json()) as { pgn?: string; error?: string };
      if (!res.ok || !data.pgn) {
        setErrorMsg(data.error || "تعذّر استيراد المباراة من الرابط.");
        return;
      }
      onPgnInputChange(data.pgn);
      onLoadAndAnalyze(data.pgn, true);
    } catch {
      setErrorMsg("تعذّر الاتصال بالخادم لاستيراد الرابط.");
    } finally {
      setLoadingUrl(false);
    }
  };

  const handleSearchChessComUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    setErrorMsg(null);
    setLoadingUser(true);
    setUserGames([]);
    try {
      const res = await fetch(
        `/api/import/chesscom-user/${encodeURIComponent(usernameInput.trim())}`
      );
      const data = (await res.json()) as {
        games?: ChessComUserGame[];
        error?: string;
      };
      if (!res.ok || !data.games) {
        setErrorMsg(data.error || "تعذّر جلب مباريات هذا الحساب.");
        return;
      }
      setUserGames(data.games);
    } catch {
      setErrorMsg("تعذّر الاتصال بواجهة Chess.com حاليًا.");
    } finally {
      setLoadingUser(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      if (!text.trim()) {
        setErrorMsg("الملف المختار فارغ.");
        return;
      }
      onPgnInputChange(text);
      onLoadAndAnalyze(text, true);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/45 px-3 py-2 text-xs text-[#FECACA]"
        >
          {errorMsg}
        </div>
      )}

      {/* Import by URL */}
      <form onSubmit={handleImportUrl} className="space-y-2">
        <label className="text-xs font-semibold text-[#D3E7F2] flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5 text-[#20C5C7]" />
          استيراد من رابط Lichess أو Chess.com
        </label>
        <div className="flex gap-1.5">
          <input
            type="url"
            dir="ltr"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://lichess.org/... أو chess.com/game/live/..."
            className="flex-1 min-w-0 rounded-lg bg-[#041E2E] border border-white/15 px-2.5 py-2 text-xs font-mono text-white placeholder:text-[#8FB4C9]/55 focus:outline-none focus:border-[#20C5C7]"
          />
          <button
            type="submit"
            disabled={loadingUrl || !urlInput.trim()}
            className="px-3 py-2 rounded-lg bg-[#0C3D59] hover:bg-[#135377] disabled:opacity-40 text-xs font-semibold text-[#20C5C7] shrink-0 flex items-center gap-1"
          >
            {loadingUrl ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              "جلب"
            )}
          </button>
        </div>
      </form>

      {/* Import by Chess.com Username */}
      <form onSubmit={handleSearchChessComUser} className="space-y-2">
        <label className="text-xs font-semibold text-[#D3E7F2] flex items-center gap-1.5">
          <UserSearch className="w-3.5 h-3.5 text-[#20C5C7]" />
          أحدث مباريات حساب Chess.com
        </label>
        <div className="flex gap-1.5">
          <input
            type="text"
            dir="ltr"
            value={usernameInput}
            onChange={(e) => setUsernameInput(e.target.value)}
            placeholder="اسم المستخدم (مثل Hikaru)"
            className="flex-1 min-w-0 rounded-lg bg-[#041E2E] border border-white/15 px-2.5 py-2 text-xs font-mono text-white placeholder:text-[#8FB4C9]/55 focus:outline-none focus:border-[#20C5C7]"
          />
          <button
            type="submit"
            disabled={loadingUser || !usernameInput.trim()}
            className="px-3 py-2 rounded-lg bg-[#0C3D59] hover:bg-[#135377] disabled:opacity-40 text-xs font-semibold text-[#20C5C7] shrink-0 flex items-center gap-1"
          >
            {loadingUser ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              "بحث"
            )}
          </button>
        </div>

        {userGames.length > 0 && (
          <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-lg bg-[#041E2E]/90 border border-white/10 p-2">
            {userGames.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  onPgnInputChange(g.pgn);
                  onLoadAndAnalyze(g.pgn, true);
                }}
                className="w-full text-right rounded-md bg-[#08334C]/70 hover:bg-[#104969] px-2.5 py-2 text-xs transition-colors border border-white/5"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#E6F2F8]">
                  <span className="truncate" dir="ltr">
                    {g.white.username} ({g.white.rating}) × {g.black.username} (
                    {g.black.rating})
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#20C5C7]/15 text-[#20C5C7] shrink-0">
                    {g.timeClass}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </form>

      {/* PGN Paste & File Upload */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#D3E7F2]">
            لصق نص PGN أو رفع ملف
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2 py-1 rounded bg-[#08334C] hover:bg-[#0D4668] text-[11px] text-[#D3E7F2] flex items-center gap-1 border border-white/10"
            >
              <FileUp className="w-3 h-3 text-[#20C5C7]" />
              ملف PGN
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pgn,text/plain"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        </div>

        <textarea
          dir="ltr"
          rows={5}
          value={pgnInput}
          onChange={(e) => onPgnInputChange(e.target.value)}
          placeholder='[Event "..."]&#10;1. e4 e5 2. Nf3 Nc6 ...'
          className="w-full rounded-lg bg-[#041E2E] border border-white/15 p-2.5 text-xs font-mono text-[#E6F2F8] placeholder:text-[#8FB4C9]/45 focus:outline-none focus:border-[#20C5C7] resize-y"
        />

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={isAnalyzing || !pgnInput.trim()}
            onClick={() => onLoadAndAnalyze(pgnInput, true)}
            className="w-full py-2.5 px-4 rounded-lg bg-[#20C5C7] hover:bg-[#19AEB0] disabled:opacity-45 disabled:cursor-not-allowed text-[#031B29] text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-[#20C5C7]/15"
          >
            {isAnalyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>حلّل المباراة</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!pgnInput.trim()}
              onClick={() => onLoadAndAnalyze(pgnInput, false)}
              className="py-2 px-3 rounded-lg bg-[#08334C] hover:bg-[#0D4668] disabled:opacity-40 text-xs font-semibold text-[#D3E7F2] border border-white/10 flex items-center justify-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 text-[#20C5C7]" />
              استعراض فقط
            </button>

            <button
              type="button"
              onClick={() => {
                onPgnInputChange(SAMPLE_TRAINING_PGN);
                onLoadAndAnalyze(SAMPLE_TRAINING_PGN, true);
              }}
              className="py-2 px-3 rounded-lg bg-[#08334C] hover:bg-[#0D4668] text-xs font-semibold text-[#20C5C7] border border-[#20C5C7]/30 flex items-center justify-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" />
              المباراة التدريبية
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
