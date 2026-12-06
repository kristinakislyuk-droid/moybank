import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { restoreDeletedRecord } from "./trash";

describe("restoring deleted records", () => {
  beforeEach(() => rpc.mockReset());
  it("restores by archive id through the owner-checked operation, without accepting a replacement snapshot", async () => {
    rpc.mockResolvedValue({ error: null });
    await restoreDeletedRecord("7a3e3c71-557d-4c0d-944e-785e7b267b77");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("restore_deleted_record", { p_id: "7a3e3c71-557d-4c0d-944e-785e7b267b77" });
  });
  it("does not report success when access to the deleted record is refused", async () => {
    const error = new Error("TRASH_NOT_FOUND");
    rpc.mockResolvedValue({ error });
    await expect(restoreDeletedRecord("other-owner-record")).rejects.toBe(error);
  });
});