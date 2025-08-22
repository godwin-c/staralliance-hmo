import { FaCheckCircle, FaUserPlus, FaClipboardList } from "react-icons/fa";

const menuItems = [
  {
    label: "Check Eligibility",
    key: "check-eligibility",
    icon: <FaCheckCircle />,
  },
  {
    label: "Register Enrolee",
    key: "register-enrolee",
    icon: <FaUserPlus />,
  },
  {
    label: "Create Encounter",
    key: "create-encounter",
    icon: <FaClipboardList />,
  },
];

// const menuItems = [
//   {
//     label: "Check Eligibility",
//     key: "check-eligibility",
//     path: "/",
//     icon: <FaCheckCircle />,
//   },
//   {
//     label: "Register Enrolee",
//     key: "register-enrolee",
//     path: "/register-enrolee",
//     icon: <FaUserPlus />,
//   },
//   {
//     label: "Create Encounter",
//     key: "create-encounter",
//     path: "/create-encounter",
//     icon: <FaClipboardList />,
//   },
// ];

export default menuItems;
