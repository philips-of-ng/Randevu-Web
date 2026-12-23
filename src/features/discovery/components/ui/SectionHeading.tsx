import React from "react";

/** Editorial section header: small index label, serif title, optional action on the right. */
export const SectionHeading: React.FC<{
  label?: string;
  title: React.ReactNode;
  action?: React.ReactNode;
  id?: string;
}> = ({ label, title, action, id }) => (
  <div className="mb-6 flex items-end justify-between gap-4">
    <div>
      {label && (
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#E8202A]">{label}</p>
      )}
      <h2 id={id} className="font-serif text-3xl leading-none text-white sm:text-[2.6rem]">
        {title}
      </h2>
    </div>
    {action}
  </div>
);

export default SectionHeading;
