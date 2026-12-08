/**
 * LearnView Brand Mark & Logo
 * Clean geometric open-book + AI intelligence spark mark paired with LearnView wordmark.
 */

export function LearnViewMark({ size = "md", className = "" }) {
  const sizes = {
    sm: "w-9 h-9 rounded-xl",
    md: "w-10 h-10 rounded-xl",
    lg: "w-12 h-12 rounded-2xl shadow-md shadow-indigo-600/20",
  };
  const iconSizes = {
    sm: "w-5 h-5",
    md: "w-5 h-5",
    lg: "w-6 h-6",
  };

  return (
    <div
      className={`inline-flex items-center justify-center bg-[#243B80] dark:bg-[#6366F1] text-white shadow-sm shrink-0 ${sizes[size] || sizes.md} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconSizes[size] || iconSizes.md}
      >
        {/* Open book pages */}
        <path
          d="M2.75 7.5C2.75 6.67157 3.42157 6 4.25 6H8.5C10.433 6 12 7.567 12 9.5V19.25C12 18.1454 11.1046 17.25 10 17.25H4.25C3.42157 17.25 2.75 16.5784 2.75 15.75V7.5Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M21.25 7.5C21.25 6.67157 20.5784 6 19.75 6H15.5C13.567 6 12 7.567 12 9.5V19.25C12 18.1454 12.8954 17.25 14 17.25H19.75C20.5784 17.25 21.25 16.5784 21.25 15.75V7.5Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Subtle AI Intelligence Spark above center */}
        <path
          d="M12 1.75L12.75 3.5L14.5 4.25L12.75 5L12 6.75L11.25 5L9.5 4.25L11.25 3.5L12 1.75Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}

export default function LearnViewLogo({
  size = "sm",
  collapsed = false,
  tagline = "AI-Powered Learning Platform",
  className = "",
}) {
  return (
    <div className={`flex items-center gap-3 overflow-hidden ${className}`}>
      <LearnViewMark size={size} className="group-hover:scale-105 transition" />
      {!collapsed && (
        <div className="flex flex-col">
          <span className="font-extrabold text-base tracking-tight leading-tight">
            LearnView
          </span>
          {tagline && (
            <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8] tracking-wider uppercase">
              {tagline}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
