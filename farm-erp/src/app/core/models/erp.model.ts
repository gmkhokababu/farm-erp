import { AuthUser, UserRole } from './auth.model';

export type TxnModule = 'Poultry' | 'Dairy/Cow' | 'Crops/Field' | 'General';
export type TxnType = 'Expense' | 'Income' | 'Capital/Asset';
export type BatchModuleType = 'Poultry' | 'Crops/Field';
export type LandOwnershipType = 'Purchased' | 'Mortgaged' | 'Leased/Rented';
export type LandRentCycle = 'Seasonal' | 'Yearly';

export interface TransactionItem {
  Date: string;
  Project_Or_Asset_ID: string;
  Module: TxnModule | string;
  Type: TxnType | string;
  Category: string;
  Amount: number;
  Investor_Or_Paid_By: string;
  Image_URL?: string;
  Note?: string;
}

export interface ProjectBatchItem {
  Project_ID: string;
  Project_Name: string;
  Module_Type: BatchModuleType | string;
  Start_Date: string;
  Initial_Count_Or_Area?: string;
  Assigned_Investor: string;
  Status: string;
  Total_Income?: number;
  Total_Expense?: number;
  Net_Profit_Loss?: number;
}

export interface CattleItem {
  Cattle_ID: string;
  Tag_Or_Name: string;
  Breed?: string;
  Purchase_Date: string;
  Purchase_Price: number;
  Funded_By_Investor: string;
  Status: string;
  Image_URL?: string;
}

export interface LandFieldItem {
  Field_ID: string;
  Field_Name: string;
  Area_Decimal: number;
  Ownership_Type: LandOwnershipType | string;
  Capital_Or_Rent_Amount: number;
  Funded_By_Investor?: string;
  Contract_Start_Date?: string;
  Rent_Cycle?: LandRentCycle | string;
  Next_Payment_Date?: string;
  Payment_Alert_Status?: 'OVERDUE' | 'DUE SOON' | 'OK' | string;
}

export interface InvestorItem {
  Investor_ID?: string;
  Investor_Name: string;
  Assigned_Projects?: string;
  Profit_Share_Percent?: number;
  Total_Invested?: number;
  Profit_Share?: number;
  Withdrawn?: number;
  Net_Payable_Balance?: number;
  Status?: string;
}

export interface CategoryItem {
  Category_Name?: string;
  'Category Name (বাংলা / English)'?: string;
}

export interface ErpUserItem {
  User_ID: string;
  Name: string;
  Username: string;
  Role: UserRole | string;
  Allowed_Projects: string;
  Profit_Share_Percent?: number;
  Status: string;
}

export interface NotificationItem {
  Actor_User: string;
  Action_Type: string;
  Timestamp: string;
  Summary: string;
  Is_Read: boolean | string;
}

export interface ChangelogItem {
  Date: string;
  Updated_By: string;
  Version: string;
  Update_Type: string;
  Release_Date: string;
  Module_Affected: string;
  Change_Summary: string;
}

export interface DashboardPayload {
  projects?: ProjectBatchItem[];
  cattle?: CattleItem[];
  land?: LandFieldItem[];
  transactions?: TransactionItem[];
  investors?: InvestorItem[];
  categories?: CategoryItem[];
  users?: ErpUserItem[];
  notifications?: NotificationItem[];
  changelog?: ChangelogItem[];
}

export interface ApiActionResponse<T = unknown> {
  status: 'success' | 'error';
  message?: string;
  version?: string;
  nextPaymentDate?: string;
  id?: string;
  data?: T;
}

export interface ApiResponse<T = any> {
  status: 'success' | 'error' | string;
  message?: string;
  code?: string;
  references?: string[];
  id?: string;
  imageUrl?: string;
  nextPaymentDate?: string;
  version?: string;
  user?: AuthUser;
  data?: T;
}