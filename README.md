# Academic Integrity Monitor

A comprehensive blockchain-based system for monitoring academic integrity and preventing plagiarism across educational institutions. Built with Clarity smart contracts on the Stacks blockchain.

## System Overview

The Academic Integrity Monitor provides a decentralized solution for:

- **Assignment Submission & Verification**: Secure registration and tracking of academic assignments and student submissions
- **Plagiarism Detection**: Automated similarity analysis and scoring between submissions
- **Investigation Management**: Structured workflow for handling suspected academic misconduct cases
- **Educational Interventions**: Preventive educational programs and compliance tracking
- **Policy Enforcement**: Consistent application of academic integrity policies across institutions

## Architecture

The system consists of five independent smart contracts:

### 1. Assignment Registry (`assignment-registry.clar`)
- Manages course assignments and student submissions
- Stores assignment metadata (title, description, due dates)
- Records submission hashes and timestamps
- Provides submission verification capabilities

### 2. Plagiarism Detector (`plagiarism-detector.clar`)
- Analyzes submission similarity using hash-based comparison
- Calculates plagiarism risk scores
- Maintains database of submission comparisons
- Flags potentially suspicious submissions

### 3. Investigation Manager (`investigation-manager.clar`)
- Coordinates academic misconduct investigations
- Tracks investigation status and due process
- Manages investigator assignments and case updates
- Provides transparent audit trail for all actions

### 4. Intervention Program (`intervention-program.clar`)
- Administers educational integrity programs
- Tracks student participation and completion
- Manages intervention assignments for violations
- Provides compliance reporting for institutions

### 5. Policy Enforcer (`policy-enforcer.clar`)
- Maintains versioned academic integrity policies
- Enforces consistent policy application
- Manages penalty frameworks and thresholds
- Provides policy compliance verification

## Common Data Types

All contracts use standardized data structures for interoperability:

```clarity
;; Shared identifier types
(define-data-var assignment-id-counter uint u0)
(define-data-var submission-id-counter uint u0) 
(define-data-var investigation-id-counter uint u0)
(define-data-var intervention-id-counter uint u0)
(define-data-var policy-id-counter uint u0)

;; Common status enumerations
;; Investigation Status: u0=Open, u1=In-Review, u2=Concluded
;; Intervention Status: u0=Assigned, u1=In-Progress, u2=Completed
;; Policy Status: u0=Draft, u1=Active, u2=Archived
```

## Key Features

### Transparency & Auditability
- All actions are recorded on-chain with immutable timestamps
- Investigation procedures follow transparent due process
- Policy changes are versioned and publicly accessible

### Cross-Institutional Support
- Multi-institution deployment capability
- Standardized data formats for collaboration
- Shared plagiarism detection database

### Educational Focus
- Preventive intervention programs
- Progressive enforcement policies
- Student education and awareness tools

## Smart Contract Functions

Each contract provides public functions for:
- Data creation and updates (write operations)
- Query and verification (read-only operations) 
- Administrative management (authorized principals only)
- Event emission for external system integration

## Security Model

- **Role-based Access Control**: Different permission levels for students, instructors, investigators, and administrators
- **Data Integrity**: Hash-based verification of submission content
- **Immutable Audit Trail**: All investigative actions are permanently recorded
- **Privacy Protection**: Only content hashes stored, not actual submission content

## Development Setup

1. **Prerequisites**
   ```bash
   # Install Clarinet
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   cargo install clarinet-cli
   
   # Install Node.js dependencies
   npm install
   ```

2. **Contract Development**
   ```bash
   # Check contract syntax
   clarinet check
   
   # Run tests
   npm test
   
   # Interactive development
   clarinet console
   ```

3. **Project Structure**
   ```
   academic-integrity-monitor/
   ├── contracts/
   │   ├── assignment-registry.clar
   │   ├── plagiarism-detector.clar
   │   ├── investigation-manager.clar
   │   ├── intervention-program.clar
   │   └── policy-enforcer.clar
   ├── tests/
   │   ├── assignment-registry.test.js
   │   ├── plagiarism-detector.test.js
   │   ├── investigation-manager.test.js
   │   ├── intervention-program.test.js
   │   └── policy-enforcer.test.js
   ├── settings/
   │   ├── Devnet.toml
   │   ├── Testnet.toml
   │   └── Mainnet.toml
   ├── Clarinet.toml
   ├── package.json
   └── README.md
   ```

## Usage Examples

### For Educational Institutions

1. **Deploy Policy Framework**
   ```clarity
   ;; Set institutional academic integrity policy
   (contract-call? .policy-enforcer create-policy 
     "Academic Integrity Policy v2.1" 
     u85 ;; plagiarism threshold
     u5) ;; mandatory intervention hours
   ```

2. **Register Course Assignment**
   ```clarity
   ;; Create new assignment
   (contract-call? .assignment-registry create-assignment
     "CS101 Final Project"
     "Build a web application demonstrating..."
     u1640995200) ;; due date timestamp
   ```

3. **Process Student Submission**
   ```clarity
   ;; Submit student work
   (contract-call? .assignment-registry submit-work
     u1 ;; assignment-id
     0x1234567890abcdef...) ;; content hash
   ```

### For Students

1. **Check Submission Status**
   ```clarity
   ;; Verify submission was recorded
   (contract-call? .assignment-registry get-submission-info u1 u1)
   ```

2. **View Intervention Requirements**
   ```clarity
   ;; Check assigned interventions
   (contract-call? .intervention-program get-student-interventions tx-sender)
   ```

### For Investigators

1. **Open Investigation**
   ```clarity
   ;; Start plagiarism investigation
   (contract-call? .investigation-manager open-investigation
     u1 u2 ;; submission IDs
     "High similarity detected in algorithm implementation")
   ```

2. **Update Investigation Status**
   ```clarity
   ;; Progress investigation
   (contract-call? .investigation-manager update-investigation-status
     u1 ;; investigation-id
     u1) ;; status: In-Review
   ```

## Testing

The project includes comprehensive test suites using Vitest:

```bash
# Run all tests
npm test

# Run specific contract tests
npx vitest tests/assignment-registry.test.js

# Watch mode for development
npx vitest --watch
```

## Compliance & Ethics

This system is designed to:
- Promote academic integrity through education and prevention
- Ensure fair and transparent investigation processes
- Protect student privacy while maintaining institutional accountability
- Support collaborative efforts between educational institutions
- Provide clear audit trails for compliance reporting

## Contributing

1. Create feature branch from `main`
2. Implement changes with comprehensive tests
3. Ensure `clarinet check` passes
4. Verify all tests pass with `npm test`
5. Submit pull request with detailed description

## License

[Specify appropriate license for educational technology]

---

*Built with Clarity smart contracts and Clarinet development framework*
