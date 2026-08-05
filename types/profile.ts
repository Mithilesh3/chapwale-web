export type ProfileViewModel = {
  uid: string;
  fullName: string;
  phone: string;
  email: string;
  photoURL: string;
  authMethod: "phone" | "email";
  createdAt: Date | null;
  lastLogin: Date | null;
  updatedAt: Date | null;
};

export type ProfileFormValues = {
  fullName: string;
  email: string;
};

export type ProfileSaveInput = {
  uid: string;
  fullName: string;
  email: string;
  photoURL: string;
};
