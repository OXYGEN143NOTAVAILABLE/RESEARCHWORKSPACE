import React from 'react';

export function ProjectSkeletonCard() {
  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden animate-pulse flex flex-col">
      <div className="h-[112px] bg-gray-200" />
      <div className="flex flex-col flex-1 p-4 gap-3">
        <div className="space-y-2">
          <div className="h-3.5 bg-gray-200 rounded-full w-5/6" />
          <div className="h-3.5 bg-gray-100 rounded-full w-3/4" />
          <div className="h-3 bg-gray-100 rounded-full w-full mt-1" />
          <div className="h-3 bg-gray-100 rounded-full w-4/5" />
        </div>
        <div className="h-3 bg-gray-100 rounded-full w-2/5" />
        <div className="space-y-1.5">
          <div className="flex justify-between">
            <div className="h-2.5 bg-gray-100 rounded-full w-16" />
            <div className="h-2.5 bg-gray-100 rounded-full w-8" />
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full w-full" />
        </div>
      </div>
      <div className="flex items-center justify-between px-4 pb-4">
        <div className="flex -space-x-2">
          {[0, 1, 2].map(i => (
            <div key={i} className="w-6 h-6 rounded-full bg-gray-200 border-2 border-white" />
          ))}
        </div>
        <div className="h-2.5 bg-gray-100 rounded-full w-16" />
      </div>
    </div>
  );
}
