import { useCallback, useEffect, useState } from "react";
import { passkeyError } from "@/lib/passkeys";

/** Complete network and module preparation BEFORE the click that invokes the authenticator. */
export function usePreparedPasskey<T>(begin: () => Promise<{ challengeId: string; options: string }>, makeStart: (options: string) => Promise<() => Promise<T>>, enabled: boolean) {
  const [prepared, setPrepared] = useState<{ challengeId: string; start: () => Promise<T> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const renew = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => {
    setPrepared(null);
    setError(null);
    if (!enabled) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      try {
        const request = await begin();
        const start = await makeStart(request.options);
        if (!active) return;
        setPrepared({ challengeId: request.challengeId, start });
        timer = setTimeout(renew, 4 * 60 * 1000);
      } catch (failure) { if (active) setError(passkeyError(failure)); }
    })();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [begin, makeStart, enabled, version, renew]);
  return { prepared, error, renew };
}