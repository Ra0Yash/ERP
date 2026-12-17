import { registerFinanceContractProvider, fetchFeeSnapshot } from '../../dev-student/backend/src/contracts/crossModuleContracts.js';
import { registerFinanceSyncProvider } from '../../saurabh-library/backend/src/contracts.js';
import { Invoice } from '../database/models.js';
import { statement } from './ledger.js';

export function initFinance() {
  registerFinanceSyncProvider({ isFinanceReady: () => true });
  registerFinanceContractProvider({
    async getStudentFeeSummary(studentId) {
      const bills = await Invoice.find({ studentId }).sort({ dueDate: 1 });
      return bills.length ? statement(bills) : fetchFeeSnapshot(studentId);
    },
  });
}
