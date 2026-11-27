import React from 'react';

export function RupiahSign({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M4 6v14" />
      <path d="M4 6h3.5a3.5 3.5 0 0 1 0 7H4" />
      <path d="M6.5 13l3.5 7" />
      <path d="M13 10v10" />
      <path d="M13 12h2.5a3 3 0 0 1 0 6H13" />
    </svg>
  );
}
