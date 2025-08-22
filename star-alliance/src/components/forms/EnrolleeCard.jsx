import React from "react";

const EnrolleeCard = ({ enrollee }) => {
  if (!enrollee) return null;

  return (
    <div className="p-4 bg-gray-100 rounded-md shadow mb-4">
      <h3 className="text-lg font-bold mb-1">Enrollee Details</h3>
      <p>
        <strong>Name:</strong> {enrollee.name}
      </p>
      <p>
        <strong>Plan:</strong> {enrollee.plan_name}
      </p>
    </div>
  );
};

export default EnrolleeCard;
