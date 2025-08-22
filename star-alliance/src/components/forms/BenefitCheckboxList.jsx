import React from "react";

const BenefitCheckboxList = ({ benefits, selected, onToggle }) => {
  if (!benefits.length) {
    return (
      <p className="text-sm text-gray-500">
        No benefits available for this plan.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {benefits.map((b, index) => (
        <label
          key={index}
          className="flex items-center space-x-2 bg-gray-50 p-2 rounded-md border hover:shadow-md transition cursor-pointer"
        >
          <input
            type="checkbox"
            checked={selected.includes(b.benefit)}
            onChange={() => onToggle(b.benefit)}
            className="rounded border-gray-300 focus:ring-blue-500"
          />
          <span>{b.benefit}</span>
        </label>
      ))}
    </div>
  );
};

export default BenefitCheckboxList;
