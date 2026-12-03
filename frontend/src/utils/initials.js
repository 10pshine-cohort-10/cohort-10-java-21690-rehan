export const getInitials = (user) => {
  const first = user.firstName?.trim()[0] || user.username[0];
  const last = user.lastName?.trim()[0] || "";
  return (first + last).toUpperCase();
};

export const getFullName = (user) =>
  [user.firstName, user.lastName].filter(Boolean).join(" ");
