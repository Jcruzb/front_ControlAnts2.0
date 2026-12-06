import { db } from "./data";
export const getFamilyMembers = async () => db.members;
export const getCategories = async () => db.categories;
export const useAuth = () => ({ user: { id: 1, username: "ana", first_name: "Ana" }, family: { id: 1 }, logout: async () => {} });
export default function Stub() { return null; }
