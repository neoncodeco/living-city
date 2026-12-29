import { redirect } from "next/navigation";

/** There is one project for now, so the list of projects is the list of buildings. */
export default function Page() {
  redirect("/buildings");
}
