import { notFound } from "next/navigation";
import { MessageUiDevHarness } from "./harness";

export const dynamic = "force-dynamic";

function computeInitialAnchorMs(): number {
  return Date.now() - 10 * 60_000 - 5_000;
}

export default function MessageUiDevPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }
  return <MessageUiDevHarness initialAnchorMs={computeInitialAnchorMs()} />;
}
