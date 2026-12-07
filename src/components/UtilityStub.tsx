import { TransitionLink } from "@/components/TransitionLink";

function UtilityStub({
  theme = "light",
  label,
  title,
  description,
}: {
  theme?: "light" | "dark";
  label: string;
  title: string;
  description: string;
}) {
  const isDark = theme === "dark";
  return (
    <div
      data-theme={theme}
      className={`min-h-screen pt-[140px] pb-24 ${
        isDark ? "bg-black text-white" : "bg-white text-black"
      }`}
    >
      <div className="site-container flex flex-col gap-8">
        <span className="type-label">{label}</span>
        <h1 className="type-display uppercase">{title}</h1>
        <p className="type-body max-w-xl">{description}</p>
        <div>
          <TransitionLink
            href="/"
            className={`${
              isDark ? "btn-solid-white" : "btn-solid-black"
            } px-7 py-3.5 type-label inline-flex`}
          >
            Back to Home
          </TransitionLink>
        </div>
      </div>
    </div>
  );
}

export default UtilityStub;
