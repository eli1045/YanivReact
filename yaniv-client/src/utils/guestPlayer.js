const GUEST_ONLINE_NAME_KEY = "yanivGuestOnlineName";

export const getGuestOnlineName = () => {
  const existingName = localStorage.getItem(GUEST_ONLINE_NAME_KEY);

  if (existingName) {
    return existingName;
  }

  const suffix = Math.floor(1000 + Math.random() * 9000);
  const guestName = `Guest-${suffix}`;
  localStorage.setItem(GUEST_ONLINE_NAME_KEY, guestName);

  return guestName;
};
