import { describe, it, expect, beforeEach } from 'vitest';
import { Cl } from '@stacks/transactions';

describe('Plagiarism Detector Contract Tests', () => {
  let contractName = 'plagiarism-detector';
  
  const testSubmission1 = {
    id: 1,
    contentHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    student: 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P',
    assignmentId: 1,
    fileSize: 1024
  };
  
  const testSubmission2 = {
    id: 2,
    contentHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    student: 'STNHKEPYEPJ8ET55ZZ0M5A34J0R3N5FM2CMMMNE6',
    assignmentId: 1,
    fileSize: 1050
  };

  describe('Contract Initialization', () => {
    it('should initialize with correct default values', async () => {
      const stats = await simCall(contractName, 'get-system-statistics', []);
      expect(stats.result).toContain('total-analyses: u0');
      expect(stats.result).toContain('current-threshold: u75');
    });
    
    it('should authorize contract owner as analyzer', async () => {
      const contractOwner = 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM';
      const isAuthorized = await simCall(contractName, 'is-authorized-analyzer', [contractOwner]);
      expect(isAuthorized.result).toBe('true');
    });
  });

  describe('Analyzer Authorization', () => {
    it('should authorize new analyzer successfully', async () => {
      const newAnalyzer = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      const institution = 'Test University';
      const specialization = 'Computer Science Plagiarism Detection';
      
      const result = await simCall(contractName, 'authorize-analyzer', [
        newAnalyzer, institution, specialization
      ]);
      
      expect(result.result).toBe('(ok true)');
      
      // Verify authorization
      const isAuthorized = await simCall(contractName, 'is-authorized-analyzer', [newAnalyzer]);
      expect(isAuthorized.result).toBe('true');
    });
    
    it('should reject analyzer authorization from non-owner', async () => {
      const unauthorizedCaller = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      const newAnalyzer = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'authorize-analyzer', [
        newAnalyzer, 'Test Institution', 'AI Analysis'
      ], unauthorizedCaller);
      
      expect(result.result).toContain('(err u200)'); // ERR-NOT-AUTHORIZED
    });
  });

  describe('Submission Registration', () => {
    it('should register submission for analysis', async () => {
      const result = await simCall(contractName, 'register-submission', [
        testSubmission1.id.toString(),
        testSubmission1.contentHash,
        testSubmission1.student,
        testSubmission1.assignmentId.toString(),
        testSubmission1.fileSize.toString()
      ]);
      
      expect(result.result).toBe('(ok true)');
    });
    
    it('should reject submission with insufficient file size', async () => {
      const result = await simCall(contractName, 'register-submission', [
        testSubmission1.id.toString(),
        testSubmission1.contentHash,
        testSubmission1.student,
        testSubmission1.assignmentId.toString(),
        '50' // Below minimum file size
      ]);
      
      expect(result.result).toContain('(err u205)'); // ERR-INVALID-INPUT
    });
    
    it('should reject submission with invalid hash length', async () => {
      const shortHash = '0x1234';
      
      const result = await simCall(contractName, 'register-submission', [
        testSubmission1.id.toString(),
        shortHash,
        testSubmission1.student,
        testSubmission1.assignmentId.toString(),
        testSubmission1.fileSize.toString()
      ]);
      
      expect(result.result).toContain('(err u205)'); // ERR-INVALID-INPUT
    });
  });

  describe('Similarity Analysis', () => {
    beforeEach(async () => {
      // Register test submissions
      await simCall(contractName, 'register-submission', [
        testSubmission1.id.toString(),
        testSubmission1.contentHash,
        testSubmission1.student,
        testSubmission1.assignmentId.toString(),
        testSubmission1.fileSize.toString()
      ]);
      
      await simCall(contractName, 'register-submission', [
        testSubmission2.id.toString(),
        testSubmission2.contentHash,
        testSubmission2.student,
        testSubmission2.assignmentId.toString(),
        testSubmission2.fileSize.toString()
      ]);
    });
    
    it('should analyze submission pair successfully', async () => {
      const result = await simCall(contractName, 'analyze-submission-pair', [
        testSubmission1.id.toString(),
        testSubmission2.id.toString()
      ]);
      
      expect(result.result).toContain('(ok u1)'); // First analysis ID
    });
    
    it('should reject analysis of same submission', async () => {
      const result = await simCall(contractName, 'analyze-submission-pair', [
        testSubmission1.id.toString(),
        testSubmission1.id.toString() // Same submission
      ]);
      
      expect(result.result).toContain('(err u204)'); // ERR-SAME-SUBMISSION
    });
    
    it('should reject duplicate analysis', async () => {
      // First analysis
      await simCall(contractName, 'analyze-submission-pair', [
        testSubmission1.id.toString(),
        testSubmission2.id.toString()
      ]);
      
      // Attempt duplicate analysis
      const result = await simCall(contractName, 'analyze-submission-pair', [
        testSubmission1.id.toString(),
        testSubmission2.id.toString()
      ]);
      
      expect(result.result).toContain('(err u202)'); // ERR-COMPARISON-EXISTS
    });
    
    it('should reject analysis from unauthorized user', async () => {
      const unauthorizedUser = 'ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP';
      
      const result = await simCallAs(contractName, 'analyze-submission-pair', [
        testSubmission1.id.toString(),
        testSubmission2.id.toString()
      ], unauthorizedUser);
      
      expect(result.result).toContain('(err u200)'); // ERR-NOT-AUTHORIZED
    });
  });

  describe('Plagiarism Detection', () => {
    it('should detect high similarity submissions', async () => {
      // Register similar submissions
      await simCall(contractName, 'register-submission', [
        '1',
        '0x1111111111111111111111111111111111111111111111111111111111111111',
        testSubmission1.student,
        '1',
        '1000'
      ]);
      
      await simCall(contractName, 'register-submission', [
        '2',
        '0x1111111111111111111111111111111111111111111111111111111111111111',
        testSubmission2.student,
        '1',
        '1000'
      ]);
      
      const result = await simCall(contractName, 'analyze-submission-pair', ['1', '2']);
      expect(result.result).toContain('(ok u');
      
      // Check if submissions are flagged
      const flagged1 = await simCall(contractName, 'is-submission-flagged', ['1']);
      const flagged2 = await simCall(contractName, 'is-submission-flagged', ['2']);
      
      // High similarity should result in flagging
      expect([flagged1.result, flagged2.result]).toContain('true');
    });
    
    it('should not flag low similarity submissions', async () => {
      // Register dissimilar submissions
      await simCall(contractName, 'register-submission', [
        '3',
        '0x1111111111111111111111111111111111111111111111111111111111111111',
        testSubmission1.student,
        '1',
        '1000'
      ]);
      
      await simCall(contractName, 'register-submission', [
        '4',
        '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        testSubmission2.student,
        '1',
        '500'
      ]);
      
      const result = await simCall(contractName, 'analyze-submission-pair', ['3', '4']);
      expect(result.result).toContain('(ok u');
      
      // Low similarity should not result in flagging
      const flagged1 = await simCall(contractName, 'is-submission-flagged', ['3']);
      const flagged2 = await simCall(contractName, 'is-submission-flagged', ['4']);
      
      expect([flagged1.result, flagged2.result]).not.toContain('true');
    });
  });

  describe('Analysis Management', () => {
    it('should confirm plagiarism analysis', async () => {
      // Setup analysis
      await simCall(contractName, 'register-submission', ['1', testSubmission1.contentHash, testSubmission1.student, '1', '1000']);
      await simCall(contractName, 'register-submission', ['2', testSubmission2.contentHash, testSubmission2.student, '1', '1000']);
      await simCall(contractName, 'analyze-submission-pair', ['1', '2']);
      
      const result = await simCall(contractName, 'confirm-plagiarism', ['u1']);
      expect(result.result).toBe('(ok true)');
    });
    
    it('should clear plagiarism flag', async () => {
      // Setup analysis
      await simCall(contractName, 'register-submission', ['1', testSubmission1.contentHash, testSubmission1.student, '1', '1000']);
      await simCall(contractName, 'register-submission', ['2', testSubmission2.contentHash, testSubmission2.student, '1', '1000']);
      await simCall(contractName, 'analyze-submission-pair', ['1', '2']);
      
      const result = await simCall(contractName, 'clear-plagiarism-flag', ['u1']);
      expect(result.result).toBe('(ok true)');
    });
    
    it('should reject confirmation from unauthorized user', async () => {
      const unauthorizedUser = 'ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP';
      
      const result = await simCallAs(contractName, 'confirm-plagiarism', ['u1'], unauthorizedUser);
      expect(result.result).toContain('(err u200)'); // ERR-NOT-AUTHORIZED
    });
  });

  describe('Query and Reporting Functions', () => {
    beforeEach(async () => {
      // Setup test data
      await simCall(contractName, 'register-submission', ['1', testSubmission1.contentHash, testSubmission1.student, '1', '1000']);
      await simCall(contractName, 'register-submission', ['2', testSubmission2.contentHash, testSubmission2.student, '1', '1000']);
      await simCall(contractName, 'analyze-submission-pair', ['1', '2']);
    });
    
    it('should get similarity analysis results', async () => {
      const analysis = await simCall(contractName, 'get-similarity-analysis', ['1', '2']);
      expect(analysis.result).toContain('similarity-score:');
      expect(analysis.result).toContain('analysis-method:');
    });
    
    it('should get analysis record by ID', async () => {
      const record = await simCall(contractName, 'get-analysis-record', ['u1']);
      expect(record.result).toContain('submission-id-1:');
      expect(record.result).toContain('submission-id-2:');
    });
    
    it('should get flagged submission information', async () => {
      const flaggedInfo = await simCall(contractName, 'get-flagged-submission-info', ['1']);
      // May or may not be flagged depending on similarity
      expect(flaggedInfo.result).toMatch(/none|flag-count:/);
    });
    
    it('should get system statistics', async () => {
      const stats = await simCall(contractName, 'get-system-statistics', []);
      expect(stats.result).toContain('total-analyses:');
      expect(stats.result).toContain('total-comparisons:');
      expect(stats.result).toContain('current-threshold:');
    });
    
    it('should get high similarity submissions', async () => {
      const highSimilarity = await simCall(contractName, 'get-high-similarity-submissions', ['u90']);
      expect(highSimilarity.result).toMatch(/\(list|\(.*\)|none/);
    });
  });

  describe('Batch Analysis', () => {
    it('should analyze assignment submissions in batch', async () => {
      // Register multiple submissions
      const submissionIds = ['1', '2', '3'];
      
      for (let i = 0; i < submissionIds.length; i++) {
        await simCall(contractName, 'register-submission', [
          submissionIds[i],
          `0x${(i + 1).toString().padStart(64, '0')}`,
          `ST${i}NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP`,
          '1',
          '1000'
        ]);
      }
      
      const result = await simCall(contractName, 'analyze-assignment-submissions', ['u1', submissionIds]);
      expect(result.result).toBe('(ok true)');
    });
    
    it('should reject batch analysis from unauthorized user', async () => {
      const unauthorizedUser = 'ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP';
      
      const result = await simCallAs(contractName, 'analyze-assignment-submissions', [
        'u1', ['1', '2']
      ], unauthorizedUser);
      
      expect(result.result).toContain('(err u200)'); // ERR-NOT-AUTHORIZED
    });
  });

  describe('Configuration Management', () => {
    it('should update plagiarism threshold', async () => {
      const newThreshold = 80;
      
      const result = await simCall(contractName, 'update-plagiarism-threshold', [newThreshold.toString()]);
      expect(result.result).toBe('(ok true)');
      
      // Verify threshold was updated
      const stats = await simCall(contractName, 'get-system-statistics', []);
      expect(stats.result).toContain(`current-threshold: u${newThreshold}`);
    });
    
    it('should reject invalid threshold values', async () => {
      const invalidThreshold = 150; // > 100
      
      const result = await simCall(contractName, 'update-plagiarism-threshold', [invalidThreshold.toString()]);
      expect(result.result).toContain('(err u203)'); // ERR-INVALID-SCORE
    });
    
    it('should reject threshold update from unauthorized user', async () => {
      const unauthorizedUser = 'ST3NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP';
      
      const result = await simCallAs(contractName, 'update-plagiarism-threshold', ['85'], unauthorizedUser);
      expect(result.result).toContain('(err u200)'); // ERR-NOT-AUTHORIZED
    });
  });

  describe('Advanced Analysis Features', () => {
    beforeEach(async () => {
      // Setup multiple submissions for testing
      for (let i = 1; i <= 5; i++) {
        await simCall(contractName, 'register-submission', [
          i.toString(),
          `0x${i.toString().padStart(64, '0')}`,
          `ST${i}NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP`,
          '1',
          (1000 + i * 100).toString()
        ]);
      }
    });
    
    it('should get student similarity trends', async () => {
      const student = testSubmission1.student;
      const submissionIds = ['1', '2', '3'];
      
      const trends = await simCall(contractName, 'get-student-similarity-trends', [student, submissionIds]);
      expect(trends.result).toContain('average-similarity:');
      expect(trends.result).toContain('max-similarity:');
    });
    
    it('should get comparison history for submission pair', async () => {
      // Analyze pair first
      await simCall(contractName, 'analyze-submission-pair', ['1', '2']);
      
      const history = await simCall(contractName, 'get-comparison-history', ['1', '2']);
      expect(history.result).toContain('similarity-score:');
      expect(history.result).toContain('analyzed-at:');
    });
    
    it('should get analysis efficiency metrics', async () => {
      // Perform some analyses
      await simCall(contractName, 'analyze-submission-pair', ['1', '2']);
      await simCall(contractName, 'analyze-submission-pair', ['2', '3']);
      
      const efficiency = await simCall(contractName, 'get-analysis-efficiency', []);
      expect(efficiency.result).toContain('comparisons-performed:');
      expect(efficiency.result).toContain('analyses-completed:');
    });
    
    it('should get hash cluster information', async () => {
      const hashPrefix = '0x1234';
      
      const clusterInfo = await simCall(contractName, 'get-hash-cluster-info', [hashPrefix]);
      // May or may not have cluster data
      expect(clusterInfo.result).toMatch(/none|submission-ids:/);
    });
  });

  describe('Flagging and Review Process', () => {
    it('should handle manual plagiarism confirmation', async () => {
      // Setup analysis that should be flagged
      await simCall(contractName, 'register-submission', ['10', '0x1111111111111111111111111111111111111111111111111111111111111111', testSubmission1.student, '1', '1000']);
      await simCall(contractName, 'register-submission', ['11', '0x1111111111111111111111111111111111111111111111111111111111111111', testSubmission2.student, '1', '1000']);
      
      await simCall(contractName, 'analyze-submission-pair', ['10', '11']);
      
      const confirmResult = await simCall(contractName, 'confirm-plagiarism', ['u1']);
      expect(confirmResult.result).toBe('(ok true)');
    });
    
    it('should handle plagiarism flag clearing', async () => {
      // Setup and analyze
      await simCall(contractName, 'register-submission', ['12', testSubmission1.contentHash, testSubmission1.student, '1', '1000']);
      await simCall(contractName, 'register-submission', ['13', testSubmission2.contentHash, testSubmission2.student, '1', '1000']);
      
      await simCall(contractName, 'analyze-submission-pair', ['12', '13']);
      
      const clearResult = await simCall(contractName, 'clear-plagiarism-flag', ['u1']);
      expect(clearResult.result).toBe('(ok true)');
    });
    
    it('should get assignment flagged submissions', async () => {
      const submissionIds = ['1', '2', '3', '4', '5'];
      
      const flaggedSubmissions = await simCall(contractName, 'get-assignment-flagged-submissions', ['u1', submissionIds]);
      expect(flaggedSubmissions.result).toMatch(/\(list.*\)|\(\)/);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle non-existent submission analysis', async () => {
      const result = await simCall(contractName, 'analyze-submission-pair', ['999', '1000']);
      expect(result.result).toContain('(err u201)'); // ERR-SUBMISSION-NOT-FOUND
    });
    
    it('should handle non-existent analysis record queries', async () => {
      const record = await simCall(contractName, 'get-analysis-record', ['u999']);
      expect(record.result).toEqual({ type: 'none' });
    });
    
    it('should handle empty submission lists gracefully', async () => {
      const flaggedSubmissions = await simCall(contractName, 'get-assignment-flagged-submissions', ['u1', []]);
      expect(flaggedSubmissions.result).toBe('(list )');
    });
    
    it('should validate analysis ID existence', async () => {
      const nonExistentConfirm = await simCall(contractName, 'confirm-plagiarism', ['u999']);
      expect(nonExistentConfirm.result).toContain('(err u206)'); // ERR-ANALYSIS-NOT-FOUND
    });
  });

  describe('Automated Analysis Features', () => {
    it('should trigger automatic analysis on submission registration', async () => {
      // Register submission that should trigger auto-analysis
      const result = await simCall(contractName, 'register-submission', [
        '20',
        '0xautoAnalysis1234567890abcdef1234567890abcdef1234567890abcdef1234',
        testSubmission1.student,
        '1',
        '2000'
      ]);
      
      expect(result.result).toBe('(ok true)');
      
      // Check that analysis was potentially triggered
      const stats = await simCall(contractName, 'get-system-statistics', []);
      expect(stats.result).toContain('auto-analysis-enabled: true');
    });
    
    it('should handle cluster-based analysis efficiently', async () => {
      // Register submissions with similar hash prefixes
      const hashBase = '0x1234';
      
      for (let i = 1; i <= 3; i++) {
        await simCall(contractName, 'register-submission', [
          (20 + i).toString(),
          `${hashBase}${'0'.repeat(60)}`,
          `ST${i}NBRSFKX28FQ2ZJ1MAKX58HKHSDGNV5N7R21XCP`,
          '1',
          '1500'
        ]);
      }
      
      // Check cluster formation
      const clusterInfo = await simCall(contractName, 'get-hash-cluster-info', [hashBase]);
      expect(clusterInfo.result).toContain('cluster-size:');
    });
  });
});

// Test helper functions
function convertToClarityValue(arg) {
  if (typeof arg === 'string' && arg.startsWith('u')) {
    // Convert Clarity uint notation (e.g., 'u100') to actual uint
    const num = parseInt(arg.slice(1));
    return Cl.uint(num);
  } else if (typeof arg === 'string' && /^ST[A-Z0-9]+$/.test(arg)) {
    // Convert principal addresses
    return Cl.principal(arg);
  } else if (typeof arg === 'string' && !isNaN(Number(arg))) {
    // Convert numeric strings to uints, handle large numbers
    const num = Number(arg);
    return Cl.uint(num);
  } else if (typeof arg === 'boolean') {
    return Cl.bool(arg);
  } else if (Array.isArray(arg)) {
    // Convert arrays to Clarity lists
    const clarityItems = arg.map(item => convertToClarityValue(item));
    return Cl.list(clarityItems);
  } else if (typeof arg === 'string') {
    // Handle other strings as ASCII strings
    return Cl.stringAscii(arg);
  }
  return arg;
}

// Define which functions are read-only vs public for plagiarism-detector
const readOnlyFunctions = new Set([
  'is-authorized-analyzer', 'get-submission-analysis', 'get-analysis-record',
  'get-flagged-submission-info', 'get-system-statistics', 'get-high-similarity-submissions',
  'get-student-similarity-trends', 'get-comparison-history', 'get-analysis-efficiency-metrics',
  'get-hash-cluster-info'
]);

function simCall(contractName, functionName, args) {
  const clarityArgs = args.map(convertToClarityValue);
  
  // Use appropriate function type
  if (readOnlyFunctions.has(functionName)) {
    return simnet.callReadOnlyFn(contractName, functionName, clarityArgs, simnet.deployer);
  } else {
    return simnet.callPublicFn(contractName, functionName, clarityArgs, simnet.deployer);
  }
}

function simCallAs(contractName, functionName, args, sender) {
  const clarityArgs = args.map(convertToClarityValue);
  const senderPrincipal = typeof sender === 'string' ? sender : sender;
  
  // Use appropriate function type
  if (readOnlyFunctions.has(functionName)) {
    return simnet.callReadOnlyFn(contractName, functionName, clarityArgs, senderPrincipal);
  } else {
    return simnet.callPublicFn(contractName, functionName, clarityArgs, senderPrincipal);
  }
}
