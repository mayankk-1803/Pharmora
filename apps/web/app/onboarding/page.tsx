import Wizard from "./wizard";
export const metadata = {
  title: "Set up your pharmacy",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <Wizard />;
}
