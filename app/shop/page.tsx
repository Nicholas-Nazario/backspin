import { listeningSource } from "../../lib/listening-source";
import { collectionAccess } from "../../lib/session";
import { AppShell } from "../components/app-shell";
import { Shop } from "./shop";

export const metadata = { title: "Shop · Backspin" };

export default async function ShopPage() {
  const access = await collectionAccess();
  const listener = access ? await listeningSource(access.userId) : undefined;
  return (
    <AppShell active="shop">
      <Shop listener={listener} />
    </AppShell>
  );
}
