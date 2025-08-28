import { describe, it, expect, beforeEach } from 'vitest';
import { Cl } from '@stacks/transactions';

describe('Assignment Registry Contract Tests', () => {
  let contractName = 'assignment-registry';
  
  // Test data
  const testAssignment = {
    title: 'CS101 Final Project',
    description: 'Build a web application demonstrating full-stack development skills',
    courseCode: 'CS101',
    dueDate: Math.floor(Date.now() / 1000) + 86400 * 7, // 7 days from now
    maxSubmissions: 3
  };
  
  const testSubmission = {
    contentHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    fileSize: 1024,
    metadata: 'Final project submission - React app with Node.js backend'
  };

  describe('Contract Initialization', () => {
    it('should initialize with correct default values', async () => {
      // Test that contract initializes properly
      const totalAssignments = await simCall(contractName, 'get-total-assignments', []);
      const totalSubmissions = await simCall(contractName, 'get-total-submissions', []);
      
      expect(totalAssignments.result).toEqual({ type: 'uint', value: 0n });
      expect(totalSubmissions.result).toEqual({ type: 'uint', value: 0n });
    });
    
    it('should authorize contract owner as instructor', async () => {
      const contractOwner = 'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM';
      const instructorInfo = await simCall(contractName, 'get-instructor-info', [contractOwner]);
      
      expect(instructorInfo.result).toContain('is-authorized');
      expect(instructorInfo.result).toContain('true');
    });
  });

  describe('Instructor Authorization', () => {
    it('should authorize new instructor successfully', async () => {
      const newInstructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      const institution = 'Test University';
      const department = 'Computer Science';
      
      const result = await simCall(contractName, 'authorize-instructor', [
        newInstructor, institution, department
      ]);
      
      expect(result.result).toBe('(ok true)');
      
      // Verify authorization
      const instructorInfo = await simCall(contractName, 'get-instructor-info', [newInstructor]);
      expect(instructorInfo.result).toContain('is-authorized');
      expect(instructorInfo.result).toContain('true');
    });
    
    it('should reject authorization from non-owner', async () => {
      const unauthorizedCaller = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      const newInstructor = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'authorize-instructor', [
        newInstructor, 'Test Institution', 'Mathematics'
      ], unauthorizedCaller);
      
      expect(result.result).toContain('(err u100)'); // ERR-NOT-AUTHORIZED
    });
    
    it('should revoke instructor authorization', async () => {
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      
      // First authorize
      await simCall(contractName, 'authorize-instructor', [
        instructor, 'Test University', 'Physics'
      ]);
      
      // Then revoke
      const result = await simCall(contractName, 'revoke-instructor-authorization', [instructor]);
      expect(result.result).toBe('(ok true)');
      
      // Verify revocation
      const instructorInfo = await simCall(contractName, 'get-instructor-info', [instructor]);
      expect(instructorInfo.result).toBe('none');
    });
  });

  describe('Assignment Management', () => {
    it('should create assignment successfully', async () => {
      // First authorize instructor
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      await simCall(contractName, 'authorize-instructor', [
        instructor, 'Test University', 'Computer Science'
      ]);
      
      const result = await simCallAs(contractName, 'create-assignment', [
        testAssignment.title,
        testAssignment.description,
        testAssignment.courseCode,
        testAssignment.dueDate.toString(),
        testAssignment.maxSubmissions.toString()
      ], instructor);
      
      expect(result.result).toBe('(ok u1)');
      
      // Verify assignment was created
      const assignmentInfo = await simCall(contractName, 'get-assignment-info', ['u1']);
      expect(assignmentInfo.result).toContain(testAssignment.title);
      expect(assignmentInfo.result).toContain(testAssignment.courseCode);
    });
    
    it('should reject assignment creation from unauthorized user', async () => {
      const unauthorizedUser = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'create-assignment', [
        testAssignment.title,
        testAssignment.description,
        testAssignment.courseCode,
        testAssignment.dueDate.toString(),
        testAssignment.maxSubmissions.toString()
      ], unauthorizedUser);
      
      expect(result.result).toContain('(err u100)'); // ERR-NOT-AUTHORIZED
    });
    
    it('should reject assignment with past due date', async () => {
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      await simCall(contractName, 'authorize-instructor', [
        instructor, 'Test University', 'Computer Science'
      ]);
      
      const pastDueDate = Math.floor(Date.now() / 1000) - 86400; // Yesterday
      
      const result = await simCallAs(contractName, 'create-assignment', [
        testAssignment.title,
        testAssignment.description,
        testAssignment.courseCode,
        pastDueDate.toString(),
        testAssignment.maxSubmissions.toString()
      ], instructor);
      
      expect(result.result).toContain('(err u105)'); // ERR-INVALID-DUE-DATE
    });
    
    it('should update assignment successfully', async () => {
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      await simCall(contractName, 'authorize-instructor', [
        instructor, 'Test University', 'Computer Science'
      ]);
      
      // Create assignment first
      await simCallAs(contractName, 'create-assignment', [
        testAssignment.title,
        testAssignment.description,
        testAssignment.courseCode,
        testAssignment.dueDate.toString(),
        testAssignment.maxSubmissions.toString()
      ], instructor);
      
      // Update assignment
      const updatedTitle = 'CS101 Updated Final Project';
      const updatedDescription = 'Updated project requirements';
      const newDueDate = testAssignment.dueDate + 86400; // Add one day
      
      const result = await simCallAs(contractName, 'update-assignment', [
        'u1', updatedTitle, updatedDescription, newDueDate.toString()
      ], instructor);
      
      expect(result.result).toBe('(ok true)');
      
      // Verify update
      const assignmentInfo = await simCall(contractName, 'get-assignment-info', ['u1']);
      expect(assignmentInfo.result).toContain(updatedTitle);
    });
    
    it('should deactivate assignment successfully', async () => {
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      await simCall(contractName, 'authorize-instructor', [
        instructor, 'Test University', 'Computer Science'
      ]);
      
      // Create assignment first
      await simCallAs(contractName, 'create-assignment', [
        testAssignment.title,
        testAssignment.description,
        testAssignment.courseCode,
        testAssignment.dueDate.toString(),
        testAssignment.maxSubmissions.toString()
      ], instructor);
      
      // Deactivate assignment
      const result = await simCallAs(contractName, 'deactivate-assignment', ['u1'], instructor);
      expect(result.result).toBe('(ok true)');
      
      // Verify deactivation
      const assignmentInfo = await simCall(contractName, 'get-assignment-info', ['u1']);
      expect(assignmentInfo.result).toContain('is-active: false');
    });
  });

  describe('Student Submissions', () => {
    beforeEach(async () => {
      // Setup: Create authorized instructor and assignment
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      await simCall(contractName, 'authorize-instructor', [
        instructor, 'Test University', 'Computer Science'
      ]);
      
      await simCallAs(contractName, 'create-assignment', [
        testAssignment.title,
        testAssignment.description,
        testAssignment.courseCode,
        testAssignment.dueDate.toString(),
        testAssignment.maxSubmissions.toString()
      ], instructor);
    });
    
    it('should allow student to submit work', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'submit-work', [
        'u1', // assignment-id
        testSubmission.contentHash,
        testSubmission.fileSize.toString(),
        testSubmission.metadata
      ], student);
      
      expect(result.result).toBe('(ok u1)');
      
      // Verify submission was recorded
      const submissionInfo = await simCall(contractName, 'get-submission-info', ['u1']);
      expect(submissionInfo.result).toContain(student);
      expect(submissionInfo.result).toContain(testSubmission.contentHash);
    });
    
    it('should track student submission count', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Submit first time
      await simCallAs(contractName, 'submit-work', [
        'u1', testSubmission.contentHash, testSubmission.fileSize.toString(), testSubmission.metadata
      ], student);
      
      const submissionCount = await simCall(contractName, 'get-student-submissions', ['u1', student]);
      expect(submissionCount.result).toContain('total-count: u1');
      
      // Submit second time with different hash
      const secondHash = '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890';
      await simCallAs(contractName, 'submit-work', [
        'u1', secondHash, testSubmission.fileSize.toString(), 'Second submission'
      ], student);
      
      const updatedCount = await simCall(contractName, 'get-student-submissions', ['u1', student]);
      expect(updatedCount.result).toContain('total-count: u2');
    });
    
    it('should reject submission to non-existent assignment', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'submit-work', [
        'u999', // non-existent assignment
        testSubmission.contentHash,
        testSubmission.fileSize.toString(),
        testSubmission.metadata
      ], student);
      
      expect(result.result).toContain('(err u101)'); // ERR-ASSIGNMENT-NOT-FOUND
    });
    
    it('should reject submission exceeding max submissions', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Submit maximum allowed times
      for (let i = 0; i < testAssignment.maxSubmissions; i++) {
        const hash = `0x${i.toString().padStart(64, '0')}`;
        await simCallAs(contractName, 'submit-work', [
          'u1', hash, testSubmission.fileSize.toString(), `Submission ${i + 1}`
        ], student);
      }
      
      // Try to submit one more time
      const result = await simCallAs(contractName, 'submit-work', [
        'u1', '0xexceeded1234567890abcdef1234567890abcdef1234567890abcdef1234567890', 
        testSubmission.fileSize.toString(), 'Exceeded submission'
      ], student);
      
      expect(result.result).toContain('(err u104)'); // ERR-ALREADY-SUBMITTED
    });
    
    it('should mark late submissions correctly', async () => {
      // Create assignment with past due date
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      const pastDue = Math.floor(Date.now() / 1000) - 3600; // 1 hour ago
      
      await simCallAs(contractName, 'create-assignment', [
        'Late Assignment Test',
        'This assignment is past due',
        'TEST101',
        pastDue.toString(),
        '1'
      ], instructor);
      
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const result = await simCallAs(contractName, 'submit-work', [
        'u2', // second assignment
        testSubmission.contentHash,
        testSubmission.fileSize.toString(),
        testSubmission.metadata
      ], student);
      
      expect(result.result).toBe('(ok u2)');
      
      // Verify submission is marked as late
      const submissionInfo = await simCall(contractName, 'get-submission-info', ['u2']);
      expect(submissionInfo.result).toContain('is-late: true');
    });
  });

  describe('Query Functions', () => {
    beforeEach(async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Submit a test submission
      await simCallAs(contractName, 'submit-work', [
        'u1',
        testSubmission.contentHash,
        testSubmission.fileSize.toString(),
        testSubmission.metadata
      ], student);
    });
    
    it('should retrieve assignment information', async () => {
      const assignmentInfo = await simCall(contractName, 'get-assignment-info', ['u1']);
      
      expect(assignmentInfo.result).toContain(testAssignment.title);
      expect(assignmentInfo.result).toContain(testAssignment.description);
      expect(assignmentInfo.result).toContain(testAssignment.courseCode);
      expect(assignmentInfo.result).toContain('is-active: true');
    });
    
    it('should retrieve submission information', async () => {
      const submissionInfo = await simCall(contractName, 'get-submission-info', ['u1']);
      
      expect(submissionInfo.result).toContain(testSubmission.contentHash);
      expect(submissionInfo.result).toContain(testSubmission.fileSize.toString());
      expect(submissionInfo.result).toContain(testSubmission.metadata);
    });
    
    it('should check if student can submit', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      const newStudent = 'STNHKEPYEPJ8ET55ZZ0M5A34J0R3N5FM2CMMMNE6';
      
      // Student who already submitted should still be able to submit (under max)
      const canSubmit1 = await simCall(contractName, 'can-student-submit', ['u1', student]);
      expect(canSubmit1.result).toBe('true');
      
      // New student should be able to submit
      const canSubmit2 = await simCall(contractName, 'can-student-submit', ['u1', newStudent]);
      expect(canSubmit2.result).toBe('true');
    });
    
    it('should verify submission hash authenticity', async () => {
      const correctHash = testSubmission.contentHash;
      const incorrectHash = '0xwrongHash567890abcdef1234567890abcdef1234567890abcdef1234567890';
      
      // Test with correct hash
      const verifyCorrect = await simCall(contractName, 'verify-submission-hash', ['u1', correctHash]);
      expect(verifyCorrect.result).toBe('true');
      
      // Test with incorrect hash
      const verifyIncorrect = await simCall(contractName, 'verify-submission-hash', ['u1', incorrectHash]);
      expect(verifyIncorrect.result).toBe('false');
    });
    
    it('should check if assignment is past due', async () => {
      // Test current assignment (not past due)
      const pastDue1 = await simCall(contractName, 'is-assignment-past-due', ['u1']);
      expect(pastDue1.result).toBe('false');
      
      // Create assignment with past due date
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      const pastDueDate = Math.floor(Date.now() / 1000) - 3600;
      
      await simCallAs(contractName, 'create-assignment', [
        'Past Due Assignment',
        'This is past due',
        'PAST101',
        pastDueDate.toString(),
        '1'
      ], instructor);
      
      const pastDue2 = await simCall(contractName, 'is-assignment-past-due', ['u2']);
      expect(pastDue2.result).toBe('true');
    });
    
    it('should get assignment statistics', async () => {
      const stats = await simCall(contractName, 'get-assignment-stats', ['u1']);
      
      expect(stats.result).toContain('total-submissions: u1');
      expect(stats.result).toContain('avg-file-size:');
    });
    
    it('should get student submissions for assignment', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      const studentSubmissions = await simCall(contractName, 'get-student-submissions', ['u1', student]);
      expect(studentSubmissions.result).toContain('submission-ids:');
      expect(studentSubmissions.result).toContain('total-count: u1');
    });
    
    it('should get all submissions for assignment', async () => {
      const assignmentSubmissions = await simCall(contractName, 'get-assignment-submissions', ['u1']);
      expect(assignmentSubmissions.result).toContain('submission-ids:');
      expect(assignmentSubmissions.result).toContain('total-count: u1');
    });
  });

  describe('Advanced Query Features', () => {
    it('should calculate days until due date', async () => {
      const daysUntil = await simCall(contractName, 'get-days-until-due', ['u1']);
      
      // Should return some value indicating days remaining
      expect(daysUntil.result).toMatch(/\(some u\d+\)|none/);
    });
    
    it('should handle non-existent assignment queries gracefully', async () => {
      const nonExistentAssignment = await simCall(contractName, 'get-assignment-info', ['u999']);
      expect(nonExistentAssignment.result).toEqual({ type: 'none' });
      
      const nonExistentSubmission = await simCall(contractName, 'get-submission-info', ['u999']);
      expect(nonExistentSubmission.result).toEqual({ type: 'none' });
    });
    
    it('should validate assignment and submission existence', async () => {
      // Test existing assignment
      const totalAssignments = await simCall(contractName, 'get-total-assignments', []);
      expect(Number(totalAssignments.result.value)).toBeGreaterThan(0);
      
      // Test existing submission
      const totalSubmissions = await simCall(contractName, 'get-total-submissions', []);
      expect(Number(totalSubmissions.result.value)).toBeGreaterThan(0);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle empty input validation', async () => {
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      await simCall(contractName, 'authorize-instructor', [
        instructor, 'Test University', 'Computer Science'
      ]);
      
      // Test empty title
      const result = await simCallAs(contractName, 'create-assignment', [
        '', // empty title
        testAssignment.description,
        testAssignment.courseCode,
        testAssignment.dueDate.toString(),
        testAssignment.maxSubmissions.toString()
      ], instructor);
      
      expect(result.result).toContain('(err u106)'); // ERR-INVALID-INPUT
    });
    
    it('should handle zero max submissions', async () => {
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      await simCall(contractName, 'authorize-instructor', [
        instructor, 'Test University', 'Computer Science'
      ]);
      
      const result = await simCallAs(contractName, 'create-assignment', [
        testAssignment.title,
        testAssignment.description,
        testAssignment.courseCode,
        testAssignment.dueDate.toString(),
        '0' // zero max submissions
      ], instructor);
      
      expect(result.result).toContain('(err u106)'); // ERR-INVALID-INPUT
    });
    
    it('should handle invalid submission data', async () => {
      const student = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      
      // Test empty content hash
      const result = await simCallAs(contractName, 'submit-work', [
        'u1',
        '', // empty hash
        testSubmission.fileSize.toString(),
        testSubmission.metadata
      ], student);
      
      expect(result.result).toContain('(err u106)'); // ERR-INVALID-INPUT
    });
  });

  describe('Multiple Students and Assignments', () => {
    it('should handle multiple students submitting to same assignment', async () => {
      const student1 = 'ST26FVX16539KKXZKJN098Q08HRX3XBAP541MFS0P';
      const student2 = 'STNHKEPYEPJ8ET55ZZ0M5A34J0R3N5FM2CMMMNE6';
      
      // Student 1 submits
      const result1 = await simCallAs(contractName, 'submit-work', [
        'u1',
        testSubmission.contentHash,
        testSubmission.fileSize.toString(),
        'Student 1 submission'
      ], student1);
      expect(result1.result).toBe('(ok u2)'); // Second submission overall
      
      // Student 2 submits
      const result2 = await simCallAs(contractName, 'submit-work', [
        'u1',
        '0xStudent2Hash567890abcdef1234567890abcdef1234567890abcdef1234567890',
        (testSubmission.fileSize + 100).toString(),
        'Student 2 submission'
      ], student2);
      expect(result2.result).toBe('(ok u3)'); // Third submission overall
      
      // Verify assignment submission tracking
      const assignmentSubmissions = await simCall(contractName, 'get-assignment-submissions', ['u1']);
      expect(assignmentSubmissions.result).toContain('total-count: u3');
    });
    
    it('should handle multiple assignments from same instructor', async () => {
      const instructor = 'ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG';
      
      // Create second assignment
      const assignment2 = {
        title: 'CS101 Midterm Project',
        description: 'Intermediate project for midterm evaluation',
        courseCode: 'CS101',
        dueDate: Math.floor(Date.now() / 1000) + 86400 * 14,
        maxSubmissions: 2
      };
      
      const result = await simCallAs(contractName, 'create-assignment', [
        assignment2.title,
        assignment2.description,
        assignment2.courseCode,
        assignment2.dueDate.toString(),
        assignment2.maxSubmissions.toString()
      ], instructor);
      
      expect(result.result).toBe('(ok u2)'); // Second assignment
      
      // Verify total assignments increased
      const totalAssignments = await simCall(contractName, 'get-total-assignments', []);
      expect(totalAssignments.result).toEqual({ type: 'uint', value: 2n });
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

// Define which functions are read-only vs public for assignment-registry
const readOnlyFunctions = new Set([
  'get-assignment-info', 'get-submission-info', 'get-student-submissions',
  'get-assignment-submissions', 'get-assignment-stats', 'can-student-submit',
  'get-instructor-info', 'is-assignment-past-due', 'get-total-assignments',
  'get-total-submissions', 'verify-submission-hash', 'find-submissions-by-hash',
  'get-submission-count-for-student', 'get-days-until-due', 'get-assignments-by-instructor',
  'get-recent-submissions', 'get-assignment-summary'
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
