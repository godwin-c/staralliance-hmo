const formatDate = (dateString) => {
  const date = new Date(dateString);

  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const dayName = days[date.getDay()]; // Get the name of the day
  const monthName = months[date.getMonth()]; // Get the name of the month
  const day = date.getDate(); // Get the day of the month
  const year = date.getFullYear(); // Get the year

  let hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, "0"); // Add leading zero
  const isPM = hours >= 12; // Determine AM/PM
  hours = hours % 12 || 12; // Convert to 12-hour format
  const amPm = isPM ? "pm" : "am";

  return `${dayName} ${day}, ${monthName}, ${year} ${hours}:${minutes}${amPm}`;
};

export default formatDate;
