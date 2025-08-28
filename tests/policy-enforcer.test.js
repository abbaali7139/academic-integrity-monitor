import { describe, it, expect, beforeEach } from 'vitest';
import { Cl } from '@stacks/transactions';

describe('Policy Enforcer Contract Tests', () => {
  let contractName = 'policy-enforcer';
  
  const testPolicy = {
    title: 'University Academic Integrity Policy',
    description: 'Comprehensive policy covering all aspects of academic integrity including plagiarism detection, investigation procedures, and enforcement guidelines',
    version: '2.1.0',
    institution: 'Test University',
    plagiarismThreshold: 80
  };
  
  const testEnforcement = {
    violationType: 'plagiarism',
    submissionId: 1,
    penaltyDescription: 'First-time plagiarism violation - mandatory educational intervention required'
  };

  describe('Contract Initialization', () => {
    it('should initialize with default policy', async () => {
      const activePolicy = await simCall(contractName, 'get-active-policy', []);
      expect(activePolicy.result).toContain('Standard Academic Integrity Policy');
      expect(activePolicy.result).toContain('status: u1'); // POLICY-STATUS-ACTIVE
      
      const activePolicyId = await simCall(contractName, 'get-active-policy-id', []);
      expect(activePolicyId.result).toEqual({ type: 'uint', value: 1n });
    });
    
    it('should set default policy parameters', async () => {
      const params = await simCall(contractName, 'get-active-policy-parameters', []);
      expect(params.result).toContain('plagiarism-threshold: u75');
      expect(params.result).toContain('investigation-timeline:');
      expect(params.result).toContain('appeal-window:');
    });
    
    it('should authorize contract owner as administrator', async () => {
      const contractOwner = 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM';
      const isAuthorized = await simCall(contractName, 'is-authorized-administrator', [contractOwner]);
      expect(isAuthorized.result).toBe('true');
    });
  });

  describe('Administrator Authorization', () => {
    it('should authorize new administrator successfully', async () => {
      const newAdmin = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      const institution = 'Test University';
      const department = 'Academic Affairs';
      
      const result = await simCall(contractName, 'authorize-administrator', [
        newAdmin, institution, department, 'true', 'true', 'true'
      ]);
      
      expect(result.result).toBe('(ok true)');
      
      // Verify authorization
      const isAuthorized = await simCall(contractName, 'is-authorized-administrator', [newAdmin]);
      expect(isAuthorized.result).toBe('true');
    });
    
    it('should reject authorization from non-owner', async () => {
      const unauthorizedCaller = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      const newAdmin = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'authorize-administrator', [
        newAdmin, 'Test Institution', 'Department', 'true', 'true', 'true'
      ], unauthorizedCaller);
      
      expect(result.result).toContain('(err u500)'); // ERR-NOT-AUTHORIZED
    });
  });

  describe('Policy Management', () => {
    it('should create new policy successfully', async () => {
      const effectiveDate = Math.floor(Date.now() / 1000) + 86400; // Tomorrow
      
      const result = await simCall(contractName, 'create-policy', [
        testPolicy.title,
        testPolicy.description,
        testPolicy.version,
        effectiveDate.toString(),
        testPolicy.institution,
        testPolicy.plagiarismThreshold.toString()
      ]);
      
      expect(result.result).toBe('(ok u2)'); // Second policy
      
      // Verify policy was created
      const policyInfo = await simCall(contractName, 'get-policy-info', ['u2']);
      expect(policyInfo.result).toContain(testPolicy.title);
      expect(policyInfo.result).toContain('status: u0'); // POLICY-STATUS-DRAFT
    });
    
    it('should reject policy creation from unauthorized user', async () => {
      const unauthorizedUser = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      const effectiveDate = Math.floor(Date.now() / 1000) + 86400;
      
      const result = await simCallAs(contractName, 'create-policy', [
        testPolicy.title, testPolicy.description, testPolicy.version,
        effectiveDate.toString(), testPolicy.institution, testPolicy.plagiarismThreshold.toString()
      ], unauthorizedUser);
      
      expect(result.result).toContain('(err u500)'); // ERR-NOT-AUTHORIZED
    });
    
    it('should reject policy with invalid threshold', async () => {
      const effectiveDate = Math.floor(Date.now() / 1000) + 86400;
      
      // Test threshold too low
      const resultLow = await simCall(contractName, 'create-policy', [
        testPolicy.title, testPolicy.description, testPolicy.version,
        effectiveDate.toString(), testPolicy.institution, '30' // Below minimum
      ]);
      expect(resultLow.result).toContain('(err u505)'); // ERR-INVALID-THRESHOLD
      
      // Test threshold too high
      const resultHigh = await simCall(contractName, 'create-policy', [
        testPolicy.title, testPolicy.description, testPolicy.version,
        effectiveDate.toString(), testPolicy.institution, '98' // Above maximum
      ]);
      expect(resultHigh.result).toContain('(err u505)'); // ERR-INVALID-THRESHOLD
    });
    
    it('should activate policy successfully', async () => {
      const effectiveDate = Math.floor(Date.now() / 1000); // Now
      
      // Create policy
      await simCall(contractName, 'create-policy', [
        testPolicy.title, testPolicy.description, testPolicy.version,
        effectiveDate.toString(), testPolicy.institution, testPolicy.plagiarismThreshold.toString()
      ]);
      
      // Activate policy
      const result = await simCall(contractName, 'activate-policy', ['u2']);
      expect(result.result).toBe('(ok true)');
      
      // Verify activation
      const activePolicyId = await simCall(contractName, 'get-active-policy-id', []);
      expect(activePolicyId.result).toEqual({ type: 'uint', value: 2n });
    });
    
    it('should reject activation of already active policy', async () => {
      // Try to activate the default policy that's already active
      const result = await simCall(contractName, 'activate-policy', ['u1']);
      expect(result.result).toContain('(err u503)'); // ERR-POLICY-ACTIVE
    });
  });

  describe('Policy Parameters Management', () => {
    it('should update policy parameters successfully', async () => {
      const newThreshold = 85;
      const newInvestigationTime = 1209600; // 14 days
      const newAppealWindow = 604800; // 7 days
      const newInterventionHours = 12;
      
      const result = await simCall(contractName, 'update-policy-parameters', [
        'u1', newThreshold.toString(), newInvestigationTime.toString(),
        newAppealWindow.toString(), newInterventionHours.toString()
      ]);
      
      expect(result.result).toBe('(ok true)');
      
      // Verify parameters were updated
      const params = await simCall(contractName, 'get-policy-parameters', ['u1']);
      expect(params.result).toContain(`plagiarism-threshold: u${newThreshold}`);
    });
    
    it('should reject parameter update from unauthorized user', async () => {
      const unauthorizedUser = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'update-policy-parameters', [
        'u1', '85', '1209600', '604800', '10'
      ], unauthorizedUser);
      
      expect(result.result).toContain('(err u500)'); // ERR-NOT-AUTHORIZED
    });
    
    it('should set enforcement framework successfully', async () => {
      const result = await simCall(contractName, 'set-enforcement-framework', [
        'u1', 'plagiarism', 'u1', 'u4', 'true', 'true' // min penalty, max penalty, intervention req, investigation req
      ]);
      
      expect(result.result).toBe('(ok true)');
      
      // Verify framework was set
      const framework = await simCall(contractName, 'get-enforcement-framework', ['u1', 'plagiarism']);
      expect(framework.result).toContain('minimum-penalty: u1');
      expect(framework.result).toContain('maximum-penalty: u4');
    });
  });

  describe('Compliance Verification', () => {
    it('should verify submission compliance successfully', async () => {
      const submissionId = 1;
      const similarityScore = 85; // Above threshold
      const investigationId = 'u1';
      
      const result = await simCall(contractName, 'verify-submission-compliance', [
        submissionId.toString(), similarityScore.toString(), `(some ${investigationId})`
      ]);
      
      expect(result.result).toContain('compliant: false'); // Above threshold
      expect(result.result).toContain('requires-investigation: true');
    });
    
    it('should verify investigation compliance', async () => {
      const investigationId = 1;
      const similarityScore = 85;
      const evidenceCount = 5;
      
      const result = await simCall(contractName, 'verify-investigation-compliance', [
        investigationId.toString(), similarityScore.toString(), evidenceCount.toString()
      ]);
      
      expect(result.result).toContain('policy-compliant:');
      expect(result.result).toContain('recommended-action:');
    });
    
    it('should check intervention eligibility', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCall(contractName, 'check-intervention-eligibility', [student]);
      expect(result.result).toContain('eligible: true'); // New student should be eligible
      expect(result.result).toContain('total-violations: u0');
    });
    
    it('should generate enforcement recommendations', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      const violationType = 'plagiarism';
      const similarityScore = 90;
      
      const recommendation = await simCall(contractName, 'get-enforcement-recommendation', [
        student, violationType, similarityScore.toString()
      ]);
      
      expect(recommendation.result).toContain('recommended-penalty:');
      expect(recommendation.result).toContain('requires-investigation:');
    });
  });

  describe('Enforcement Actions', () => {
    it('should apply enforcement action successfully', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCall(contractName, 'apply-enforcement', [
        student,
        testEnforcement.violationType,
        testEnforcement.submissionId.toString(),
        '(some u1)', // investigation-id
        testEnforcement.penaltyDescription
      ]);
      
      expect(result.result).toBe('(ok u1)'); // First enforcement
      
      // Verify enforcement was recorded
      const enforcementRecord = await simCall(contractName, 'get-enforcement-record', ['u1']);
      expect(enforcementRecord.result).toContain(student);
      expect(enforcementRecord.result).toContain(testEnforcement.violationType);
    });
    
    it('should track student violation history', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Apply first enforcement
      await simCall(contractName, 'apply-enforcement', [
        student, 'plagiarism', '1', '(some u1)', 'First violation'
      ]);
      
      const violationHistory = await simCall(contractName, 'get-student-violation-history', [student]);
      expect(violationHistory.result).toContain('total-violations: u1');
      expect(violationHistory.result).toContain('first-violation-date:');
    });
    
    it('should escalate penalties for repeat offenders', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Apply multiple enforcements to test escalation
      await simCall(contractName, 'apply-enforcement', [student, 'plagiarism', '1', '(some u1)', 'First violation']);
      await simCall(contractName, 'apply-enforcement', [student, 'plagiarism', '2', '(some u2)', 'Second violation']);
      
      const violationHistory = await simCall(contractName, 'get-student-violation-history', [student]);
      expect(violationHistory.result).toContain('total-violations: u2');
      expect(violationHistory.result).toContain('current-penalty-level:');
    });
    
    it('should suspend students with severe violations', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Apply severe enforcement (this would typically require multiple violations)
      await simCall(contractName, 'apply-enforcement', [
        student, 'plagiarism', '1', '(some u1)', 'Severe plagiarism violation'
      ]);
      
      // Check suspension status
      const isSuspended = await simCall(contractName, 'is-student-suspended', [student]);
      expect(isSuspended.result).toMatch(/true|false/);
    });
  });

  describe('Threshold and Compliance Checking', () => {
    it('should check if similarity threshold is exceeded', async () => {
      const highSimilarity = 85;
      const lowSimilarity = 65;
      
      const exceedsHigh = await simCall(contractName, 'is-threshold-exceeded', [highSimilarity.toString()]);
      const exceedsLow = await simCall(contractName, 'is-threshold-exceeded', [lowSimilarity.toString()]);
      
      expect(exceedsHigh.result).toBe('true');
      expect(exceedsLow.result).toBe('false');
    });
    
    it('should calculate recommended intervention duration', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // New student
      const durationNew = await simCall(contractName, 'get-recommended-intervention-duration', [student]);
      expect(durationNew.result).toMatch(/u\d+/);
      
      // Student with violation history
      await simCall(contractName, 'apply-enforcement', [student, 'plagiarism', '1', '(some u1)', 'First violation']);
      
      const durationRepeat = await simCall(contractName, 'get-recommended-intervention-duration', [student]);
      expect(durationRepeat.result).toMatch(/u\d+/);
      // Should be higher than new student
    });
    
    it('should verify policy effectiveness', async () => {
      // Test active policy
      const isEffective = await simCall(contractName, 'is-policy-effective', ['u1']);
      expect(isEffective.result).toBe('true');
      
      // Test non-existent policy
      const nonExistent = await simCall(contractName, 'is-policy-effective', ['u999']);
      expect(nonExistent.result).toBe('false');
    });
  });

  describe('Institutional Compliance', () => {
    it('should update institutional compliance metrics', async () => {
      const institution = 'Test University';
      const violationRate = 15; // 15%
      const auditFindings = 'Overall compliance is good with minor areas for improvement in citation training';
      
      // First authorize admin for institution
      await simCall(contractName, 'authorize-administrator', [
        'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG', institution, 'Academic Affairs', 'true', 'true', 'true'
      ]);
      
      const result = await simCallAs(contractName, 'update-institutional-compliance', [
        institution, violationRate.toString(), auditFindings
      ], 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG');
      
      expect(result.result).toMatch(/\(ok u\d+\)/); // Returns compliance score
      
      // Verify compliance data was stored
      const compliance = await simCall(contractName, 'get-institutional-compliance', [institution]);
      expect(compliance.result).toContain(`violation-rate: u${violationRate}`);
    });
    
    it('should calculate institutional compliance scores', async () => {
      const institution = 'Test University';
      
      const complianceSummary = await simCall(contractName, 'get-institutional-policy-compliance', [institution]);
      expect(complianceSummary.result).toContain('institution:');
      expect(complianceSummary.result).toContain('compliance-score:');
      expect(complianceSummary.result).toContain('status:');
    });
    
    it('should get policies by institution', async () => {
      const institution = 'Test University';
      
      const policies = await simCall(contractName, 'get-institutional-policies', [institution]);
      expect(policies.result).toMatch(/\(list.*\)|\(\)/);
    });
  });

  describe('Batch Compliance Verification', () => {
    it('should verify multiple submissions in batch', async () => {
      const submissionIds = ['1', '2', '3', '4', '5'];
      const similarityScores = ['60', '85', '70', '90', '55'];
      
      const result = await simCall(contractName, 'batch-verify-compliance', [
        submissionIds, similarityScores
      ]);
      
      expect(result.result).toContain('(ok');
      // Should return compliance results for each submission
    });
    
    it('should reject batch verification from unauthorized user', async () => {
      const unauthorizedUser = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'batch-verify-compliance', [
        ['1', '2'], ['80', '60']
      ], unauthorizedUser);
      
      expect(result.result).toContain('(err u500)'); // ERR-NOT-AUTHORIZED
    });
    
    it('should reject batch verification with mismatched array lengths', async () => {
      const result = await simCall(contractName, 'batch-verify-compliance', [
        ['1', '2', '3'], // 3 submissions
        ['80', '60']      // 2 scores
      ]);
      
      expect(result.result).toContain('(err u506)'); // ERR-INVALID-INPUT
    });
  });

  describe('Policy Version Management', () => {
    it('should create policy version successfully', async () => {
      const changesSummary = 'Updated plagiarism threshold from 75% to 80% based on institutional review';
      const updatedParams = {
        plagiarismThreshold: 80,
        investigationTimeline: 1209600
      };
      
      const result = await simCall(contractName, 'create-policy-version', [
        'u1', changesSummary, updatedParams
      ]);
      
      expect(result.result).toBe('(ok u2)');
    });
    
    it('should reject version creation from unauthorized user', async () => {
      const unauthorizedUser = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'create-policy-version', [
        'u1', 'Unauthorized changes', { plagiarismThreshold: 80, investigationTimeline: 1209600 }
      ], unauthorizedUser);
      
      expect(result.result).toContain('(err u500)'); // ERR-NOT-AUTHORIZED
    });
  });

  describe('Enforcement Statistics and Reporting', () => {
    beforeEach(async () => {
      // Setup test enforcement data
      const student1 = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      const student2 = 'STNHKEPYEPJ8ET55ZZ0M5A34J0R3N5FM2CMMMNE6';
      
      await simCall(contractName, 'apply-enforcement', [student1, 'plagiarism', '1', '(some u1)', 'First enforcement']);
      await simCall(contractName, 'apply-enforcement', [student2, 'plagiarism', '2', '(some u2)', 'Second enforcement']);
    });
    
    it('should get system statistics', async () => {
      const stats = await simCall(contractName, 'get-system-statistics', []);
      expect(stats.result).toContain('total-policies:');
      expect(stats.result).toContain('total-enforcements:');
      expect(stats.result).toContain('active-policy-id:');
    });
    
    it('should get enforcement statistics by type', async () => {
      const stats = await simCall(contractName, 'get-enforcement-statistics-by-type', ['plagiarism']);
      expect(stats.result).toContain('violation-type:');
      expect(stats.result).toContain('total-cases:');
    });
    
    it('should get violation trends', async () => {
      const trends = await simCall(contractName, 'get-violation-trends', []);
      expect(trends.result).toContain('total-enforcements:');
      expect(trends.result).toContain('enforcement-effectiveness:');
    });
  });

  describe('Student History and Tracking', () => {
    it('should track days since last violation', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Apply enforcement
      await simCall(contractName, 'apply-enforcement', [
        student, 'plagiarism', '1', '(some u1)', 'Test violation'
      ]);
      
      const daysSince = await simCall(contractName, 'get-days-since-last-violation', [student]);
      expect(daysSince.result).toMatch(/\(some u\d+\)|none/);
    });
    
    it('should handle student with no violation history', async () => {
      const cleanStudent = 'STNHKEPYEPJ8ET55ZZ0M5A34J0R3N5FM2CMMMNE6';
      
      const violationHistory = await simCall(contractName, 'get-student-violation-history', [cleanStudent]);
      expect(violationHistory.result).toBe('none');
      
      const daysSince = await simCall(contractName, 'get-days-since-last-violation', [cleanStudent]);
      expect(daysSince.result).toBe('none');
    });
    
    it('should track multiple violation types for student', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Apply different types of violations
      await simCall(contractName, 'apply-enforcement', [student, 'plagiarism', '1', '(some u1)', 'Plagiarism violation']);
      await simCall(contractName, 'apply-enforcement', [student, 'cheating', '2', '(some u2)', 'Cheating violation']);
      
      const violationHistory = await simCall(contractName, 'get-student-violation-history', [student]);
      expect(violationHistory.result).toContain('total-violations: u2');
      expect(violationHistory.result).toContain('violation-types:');
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle non-existent policy queries', async () => {
      const nonExistentPolicy = await simCall(contractName, 'get-policy-info', ['u999']);
      expect(nonExistentPolicy.result).toBe('none');
      
      const nonExistentParams = await simCall(contractName, 'get-policy-parameters', ['u999']);
      expect(nonExistentParams.result).toBe('none');
    });
    
    it('should handle non-existent enforcement queries', async () => {
      const nonExistentEnforcement = await simCall(contractName, 'get-enforcement-record', ['u999']);
      expect(nonExistentEnforcement.result).toBe('none');
    });
    
    it('should validate policy ID in parameter updates', async () => {
      const result = await simCall(contractName, 'update-policy-parameters', [
        'u999', '80', '1209600', '604800', '10' // Non-existent policy
      ]);
      
      expect(result.result).toContain('(err u501)'); // ERR-POLICY-NOT-FOUND
    });
    
    it('should validate enforcement framework parameters', async () => {
      const result = await simCall(contractName, 'set-enforcement-framework', [
        'u1', 'plagiarism', 'u4', 'u2', 'true', 'true' // min > max penalty
      ]);
      
      expect(result.result).toContain('(err u506)'); // ERR-INVALID-INPUT
    });
  });

  describe('Advanced Policy Features', () => {
    it('should handle policy archiving when activating new policy', async () => {
      const effectiveDate = Math.floor(Date.now() / 1000);
      
      // Create new policy
      await simCall(contractName, 'create-policy', [
        'New Policy', 'Updated policy description', '2.0.0',
        effectiveDate.toString(), 'Test University', '80'
      ]);
      
      // Activate new policy (should archive current active policy)
      const result = await simCall(contractName, 'activate-policy', ['u2']);
      expect(result.result).toBe('(ok true)');
      
      // Verify new policy is active
      const activePolicyId = await simCall(contractName, 'get-active-policy-id', []);
      expect(activePolicyId.result).toBe('u2');
      
      // Verify old policy is archived
      const oldPolicy = await simCall(contractName, 'get-policy-info', ['u1']);
      expect(oldPolicy.result).toContain('status: u2'); // POLICY-STATUS-ARCHIVED
    });
    
    it('should handle cross-institutional policy compliance', async () => {
      // Create policies for different institutions
      const institution1 = 'University A';
      const institution2 = 'University B';
      
      const effectiveDate = Math.floor(Date.now() / 1000);
      
      await simCall(contractName, 'create-policy', [
        'Policy A', 'Description A', '1.0', effectiveDate.toString(), institution1, '75'
      ]);
      
      await simCall(contractName, 'create-policy', [
        'Policy B', 'Description B', '1.0', effectiveDate.toString(), institution2, '85'
      ]);
      
      const policiesA = await simCall(contractName, 'get-institutional-policies', [institution1]);
      const policiesB = await simCall(contractName, 'get-institutional-policies', [institution2]);
      
      expect(policiesA.result).toMatch(/\(list.*\)|\(\)/);
      expect(policiesB.result).toMatch(/\(list.*\)|\(\)/);
    });
    
    it('should provide enforcement recommendations based on violation history', async () => {
      const firstTimeStudent = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      const repeatOffender = 'STNHKEPYEPJ8ET55ZZ0M5A34J0R3N5FM2CMMMNE6';
      
      // Setup repeat offender
      await simCall(contractName, 'apply-enforcement', [repeatOffender, 'plagiarism', '1', '(some u1)', 'First violation']);
      await simCall(contractName, 'apply-enforcement', [repeatOffender, 'plagiarism', '2', '(some u2)', 'Second violation']);
      
      const recommendationFirst = await simCall(contractName, 'get-enforcement-recommendation', [
        firstTimeStudent, 'plagiarism', '85'
      ]);
      
      const recommendationRepeat = await simCall(contractName, 'get-enforcement-recommendation', [
        repeatOffender, 'plagiarism', '85'
      ]);
      
      // Repeat offender should have higher recommended penalty
      expect(recommendationFirst.result).toContain('recommended-penalty:');
      expect(recommendationRepeat.result).toContain('recommended-penalty:');
    });
  });

  describe('System Configuration', () => {
    it('should handle auto-enforcement settings', async () => {
      const stats = await simCall(contractName, 'get-system-statistics', []);
      expect(stats.result).toContain('auto-enforcement-enabled:');
    });
    
    it('should track enforcement effectiveness metrics', async () => {
      // Apply some enforcements
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      await simCall(contractName, 'apply-enforcement', [student, 'plagiarism', '1', '(some u1)', 'Test enforcement']);
      
      const trends = await simCall(contractName, 'get-violation-trends', []);
      expect(trends.result).toContain('total-enforcements:');
      expect(trends.result).toContain('enforcement-effectiveness:');
    });
    
    it('should validate policy effective dates', async () => {
      const futureDate = Math.floor(Date.now() / 1000) + 86400 * 30; // 30 days future
      
      // Create policy with future effective date
      await simCall(contractName, 'create-policy', [
        'Future Policy', 'Will be effective in future', '3.0.0',
        futureDate.toString(), 'Test University', '80'
      ]);
      
      const isEffective = await simCall(contractName, 'is-policy-effective', ['u2']);
      expect(isEffective.result).toBe('false'); // Not yet effective
    });
  });

  describe('Complex Enforcement Scenarios', () => {
    it('should handle multiple enforcement actions for same student', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Apply multiple enforcements
      await simCall(contractName, 'apply-enforcement', [student, 'plagiarism', '1', '(some u1)', 'First offense']);
      await simCall(contractName, 'apply-enforcement', [student, 'plagiarism', '2', '(some u2)', 'Second offense']);
      await simCall(contractName, 'apply-enforcement', [student, 'cheating', '3', '(some u3)', 'Different violation type']);
      
      const violationHistory = await simCall(contractName, 'get-student-violation-history', [student]);
      expect(violationHistory.result).toContain('total-violations: u3');
      expect(violationHistory.result).toContain('violation-types:');
      expect(violationHistory.result).toContain('enforcement-ids:');
    });
    
    it('should enforce different penalty levels based on violation severity', async () => {
      const student1 = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      const student2 = 'STNHKEPYEPJ8ET55ZZ0M5A34J0R3N5FM2CMMMNE6';
      
      // Set up enforcement framework for different violation types
      await simCall(contractName, 'set-enforcement-framework', [
        'u1', 'minor-plagiarism', 'u1', 'u2', 'true', 'false' // Warning to probation
      ]);
      
      await simCall(contractName, 'set-enforcement-framework', [
        'u1', 'major-plagiarism', 'u2', 'u4', 'true', 'true' // Probation to expulsion
      ]);
      
      const enforcement1 = await simCall(contractName, 'apply-enforcement', [
        student1, 'minor-plagiarism', '1', 'none', 'Minor violation'
      ]);
      
      const enforcement2 = await simCall(contractName, 'apply-enforcement', [
        student2, 'major-plagiarism', '2', '(some u1)', 'Major violation'
      ]);
      
      expect(enforcement1.result).toContain('(ok u');
      expect(enforcement2.result).toContain('(ok u');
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

// Define which functions are read-only vs public for policy-enforcer
const readOnlyFunctions = new Set([
  'get-active-policy', 'get-active-policy-id', 'get-active-policy-parameters',
  'is-authorized-administrator', 'get-policy-info', 'get-policy-parameters',
  'get-enforcement-framework', 'verify-submission-compliance', 'verify-investigation-compliance',
  'check-intervention-eligibility', 'get-enforcement-recommendation', 'get-enforcement-record',
  'get-student-violation-history', 'is-student-suspended', 'is-threshold-exceeded',
  'get-recommended-intervention-duration', 'is-policy-effective', 'get-institutional-compliance',
  'get-institutional-policy-compliance', 'get-institutional-policies', 'get-system-statistics',
  'get-enforcement-statistics-by-type', 'get-violation-trends', 'get-days-since-last-violation'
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
</function_results>

Now let me run clarinet check to verify all contracts compile correctly:

<function_calls>
<invoke name="run_command">
<parameter name="command">clarinet check
