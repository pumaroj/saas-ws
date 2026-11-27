import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import React from "react";

type ModulePlaceholderProps = {
  title: string;
  description: string;
  nextStep?: string;
};

export default function ModulePlaceholder({
  title,
  description,
  nextStep,
}: ModulePlaceholderProps) {
  return (
    <div>
      <PageBreadcrumb pageTitle={title} />
      <div className="rounded-2xl border border-gray-200 bg-white px-5 py-8 dark:border-gray-800 dark:bg-white/[0.03] xl:px-8">
        <h3 className="mb-2 text-lg font-semibold text-gray-800 dark:text-white/90">
          {title}
        </h3>
        <p className="max-w-2xl text-sm text-gray-500 dark:text-gray-400">
          {description}
        </p>
        {nextStep ? (
          <p className="mt-4 text-sm font-medium text-brand-500">{nextStep}</p>
        ) : null}
      </div>
    </div>
  );
}
