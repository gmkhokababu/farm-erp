export type Role = 'Admin' | 'ManagingPartner' | 'Investor' | 'Staff';
export type ModuleName = 'Poultry' | 'Dairy/Cow' | 'Crops/Field' | 'General';
export type TxnType = 'Income' | 'Expense' | 'Capital/Asset';

export interface User {
  User_ID: string;
  Username: string;
  Name: string;
  Role: Role;
  Allowed_Projects: string;
  Can_Add_Users: boolean;
  Status: 'Active' | 'Inactive';
  Profit_Share_Percent: number;
}
export interface UserInput extends Partial<User> {
  passwordHash?: string;
}

export interface Project {
  Project_ID: string;
  Project_Name: string;
  Module_Type: 'Poultry' | 'Crops/Field';
  Tracking_Mode: 'Batch-based';
  Start_Date: string;
  Initial_Count_Or_Area: number;
  Assigned_Investor: string;
  Status: 'Running' | 'Completed' | 'Paused';
  Total_Income: number;
  Total_Expense: number;
  Net_Profit_Loss: number;
  Notes: string;
}

export interface Cattle {
  Cattle_ID: string;
  Tag_Or_Name: string;
  Breed: string;
  Purchase_Date: string;
  Purchase_Price: number;
  Funded_By_Investor: string;
  Status: 'Active' | 'Sold' | 'Deceased';
  Notes: string;
}

export type OwnershipType = 'Purchased' | 'Mortgaged' | 'Leased/Rented';
export type RentCycle = 'Seasonal' | 'Yearly' | 'N/A';
export type AlertStatus = 'OVERDUE' | 'DUE SOON' | 'OK' | 'N/A';

export interface LandField {
  Field_ID: string;
  Field_Name: string;
  Area_Decimal: number;
  Ownership_Type: OwnershipType;
  Capital_Or_Rent_Amount: number;
  Funded_By_Investor: string;
  Rent_Cycle: RentCycle;
  Contract_Start_Date: string;
  Next_Payment_Date: string;
  Payment_Alert_Status: AlertStatus;
  Status: 'Active' | 'Closed';
  Notes: string;
}

export interface Investor {
  Investor_Name: string;
  Assigned_Projects: string;
  Profit_Share_Percent: number;
  Total_Invested: number;
  Profit_Share: number;
  Withdrawn: number;
  Net_Payable_Balance: number;
  Status: 'Active' | 'Inactive';
}

export interface Transaction {
  Txn_ID: string;
  Date: string;
  Month_Year: string;
  Project_Or_Asset_ID: string;
  Module: ModuleName;
  Type: TxnType;
  Category: string;
  Amount: number;
  Investor_Or_Paid_By: string;
  Settlement_Status: 'Settled' | 'Pending';
  Image_URL: string;
  Added_By: string;
  Note: string;
}
export interface TransactionInput extends Partial<Transaction> {
  imageBase64?: string;
  imageName?: string;
}

export interface Category {
  Category_Name: string;
  Module: ModuleName;
  Type: TxnType;
}

export type ActionType = 'ADD' | 'EDIT' | 'DELETE' | 'PAYMENT_DUE';
export interface LogEntry {
  Log_ID: string;
  Timestamp: string;
  Actor_User: string;
  Action_Type: ActionType;
  Target_Module: string;
  Record_ID: string;
  Summary: string;
  Is_Read: boolean;
}

export interface ChangelogEntry {
  Version: string;
  Update_Type: 'Major' | 'Minor' | 'Basic/Patch';
  Date: string;
  Module_Affected: string;
  Change_Summary: string;
  Updated_By: string;
}

export interface Reference {
  sheet: string;
  field: string;
  id: string;
  label: string;
}

export interface ApiResponse<T = unknown> {
  status: 'success' | 'error';
  message?: string;
  code?: string;
  references?: Reference[];
  data?: T;
  user?: User;
  token?: string;
  id?: string;
  nextPaymentDate?: string;
  dashboard?: DashboardData;
}

export interface DashboardData {
  projects: Project[];
  cattle: Cattle[];
  land: LandField[];
  investors: Investor[];
  transactions: Transaction[];
  categories: Category[];
  users: User[];
  logs: LogEntry[];
  changelog: ChangelogEntry[];
}

export interface AssetOption {
  id: string;
  label: string;
  group: 'Projects' | 'Cattle' | 'Land' | 'General';
}

export interface Toast {
  id: number;
  text: string;
  kind: 'success' | 'danger' | 'info';
}

export interface AuthPayload {
  username: string;
  token: string;
}
