export type TransactionType = 'income' | 'expense';

export type TransactionSortOrder = 'OLDEST_TO_NEWEST' | 'NEWEST_TO_OLDEST';

export interface Transaction {
  description: string;
  amount: number;
  type: TransactionType;
  startDate: string;
}

export interface Account {
  _id: string;
  name: string;
  balance: number;
  transactions: Transaction[];
  userId: string;
}

export interface UserSettings {
  userId: string;
  transactionSortOrder: TransactionSortOrder;
}
