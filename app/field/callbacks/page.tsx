import { fieldCallbacksPage } from "@/lib/actions/field-callbacks";
import { CallbacksDesk } from "./callbacks-desk";

export const dynamic = "force-dynamic";

/** Callback requests from the app; every SkyWin staff role can see, call and log them. */
export default async function FieldCallbacksPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const data = await fieldCallbacksPage(status ?? "open");
  return <CallbacksDesk filter={data.filter} requests={data.requests} counts={data.counts} />;
}
