import { BucketHealth, BucketType } from './enums';
import { Bucket, BucketAllocation, BucketTransfer, Expense } from './types';
import { allocateByPercentage } from './money';

export interface BucketValidationResult {
  valid: boolean;
  totalPercentage: number;
  error?: string;
}

export function validateBucketPercentages(
  buckets: Pick<Bucket, 'percentage' | 'deletedAt'>[],
): BucketValidationResult {
  const active = buckets.filter((b) => b.deletedAt === null);
  const total = Number(active.reduce((sum, b) => sum + b.percentage, 0).toFixed(2));
  if (active.length === 0) {
    return { valid: false, totalPercentage: 0, error: 'At least one bucket is required.' };
  }
  if (active.some((b) => b.percentage < 0 || b.percentage > 100)) {
    return {
      valid: false,
      totalPercentage: total,
      error: 'Each bucket percentage must be between 0 and 100.',
    };
  }
  if (Math.abs(total - 100) > 0.001) {
    return {
      valid: false,
      totalPercentage: total,
      error: `Bucket percentages must total 100% (currently ${total}%).`,
    };
  }
  return { valid: true, totalPercentage: total };
}

export function computeAllocationsForIncome(
  incomeMinor: number,
  buckets: Bucket[],
): { bucketId: string; allocatedMinor: number }[] {
  const active = buckets.filter((b) => b.deletedAt === null);
  const amounts = allocateByPercentage(
    incomeMinor,
    active.map((b) => b.percentage),
  );
  return active.map((b, idx) => ({
    bucketId: b.id,
    allocatedMinor: amounts[idx] ?? 0,
  }));
}

export function getBucketSpentMinor(
  bucketId: string,
  expenses: Pick<Expense, 'bucketId' | 'amountMinor' | 'deletedAt'>[],
): number {
  return expenses
    .filter((e) => e.deletedAt === null && e.bucketId === bucketId)
    .reduce((sum, e) => sum + e.amountMinor, 0);
}

export function getBucketTransferNetMinor(
  bucketId: string,
  transfers: Pick<BucketTransfer, 'fromBucketId' | 'toBucketId' | 'amountMinor' | 'deletedAt'>[],
): number {
  return transfers
    .filter((t) => t.deletedAt === null)
    .reduce((net, t) => {
      if (t.toBucketId === bucketId) return net + t.amountMinor;
      if (t.fromBucketId === bucketId) return net - t.amountMinor;
      return net;
    }, 0);
}

export function getBucketRemainingMinor(
  allocation: Pick<BucketAllocation, 'bucketId' | 'allocatedMinor'>,
  expenses: Pick<Expense, 'bucketId' | 'amountMinor' | 'deletedAt'>[],
  transfers: Pick<BucketTransfer, 'fromBucketId' | 'toBucketId' | 'amountMinor' | 'deletedAt'>[] = [],
): number {
  const spent = getBucketSpentMinor(allocation.bucketId, expenses);
  const transferNet = getBucketTransferNetMinor(allocation.bucketId, transfers);
  return allocation.allocatedMinor + transferNet - spent;
}

/**
 * Safe to spend = total remaining across all SPEND buckets only.
 * LOCKED buckets are excluded.
 */
export function calculateSafeToSpendMinor(
  allocations: BucketAllocation[],
  expenses: Expense[],
  transfers: BucketTransfer[] = [],
): number {
  return allocations
    .filter((a) => a.deletedAt === null && a.bucketType === BucketType.SPEND)
    .reduce((sum, a) => sum + getBucketRemainingMinor(a, expenses, transfers), 0);
}

export function getBucketHealth(allocatedMinor: number, spentMinor: number): BucketHealth {
  if (allocatedMinor <= 0) {
    return spentMinor > 0 ? BucketHealth.OVER : BucketHealth.ON_TRACK;
  }
  if (spentMinor > allocatedMinor) {
    return BucketHealth.OVER;
  }
  const ratio = spentMinor / allocatedMinor;
  if (ratio >= 0.8) {
    return BucketHealth.NEARLY_USED;
  }
  return BucketHealth.ON_TRACK;
}

export interface TransferValidationResult {
  valid: boolean;
  error?: string;
}

export function validateBucketTransfer(params: {
  fromBucket: Pick<Bucket, 'id' | 'type' | 'name'>;
  toBucket: Pick<Bucket, 'id' | 'type' | 'name'>;
  amountMinor: number;
  reason: string;
}): TransferValidationResult {
  const { fromBucket, toBucket, amountMinor, reason } = params;
  if (fromBucket.id === toBucket.id) {
    return { valid: false, error: 'Source and destination buckets must be different.' };
  }
  if (fromBucket.type === BucketType.LOCKED) {
    return { valid: false, error: `Cannot transfer out of locked bucket "${fromBucket.name}".` };
  }
  if (toBucket.type === BucketType.LOCKED) {
    return { valid: false, error: `Cannot transfer into locked bucket "${toBucket.name}".` };
  }
  if (amountMinor <= 0) {
    return { valid: false, error: 'Transfer amount must be greater than zero.' };
  }
  if (reason.trim().length < 3) {
    return { valid: false, error: 'Please provide a brief reason for this transfer.' };
  }
  return { valid: true };
}
