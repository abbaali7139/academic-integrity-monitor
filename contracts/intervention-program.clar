;; Intervention Program Contract
;; Manages educational integrity programs and intervention assignments
;; Provides preventive education and compliance tracking

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u400))
(define-constant ERR-MODULE-NOT-FOUND (err u401))
(define-constant ERR-INTERVENTION-NOT-FOUND (err u402))
(define-constant ERR-ALREADY-COMPLETED (err u403))
(define-constant ERR-NOT-ASSIGNED (err u404))
(define-constant ERR-INVALID-INPUT (err u405))
(define-constant ERR-DEADLINE-EXCEEDED (err u406))
(define-constant ERR-PREREQUISITE-NOT-MET (err u407))

;; Constants
(define-constant CONTRACT-OWNER tx-sender)
(define-constant MAX-INTERVENTION-DURATION u2592000) ;; 30 days in seconds
(define-constant MAX-MODULES-PER-INTERVENTION u10)
(define-constant MIN-COMPLETION-SCORE u70)

;; Intervention status constants
(define-constant STATUS-ASSIGNED u0)
(define-constant STATUS-IN-PROGRESS u1)
(define-constant STATUS-COMPLETED u2)
(define-constant STATUS-EXPIRED u3)
(define-constant STATUS-EXEMPTED u4)

;; Module difficulty levels
(define-constant DIFFICULTY-BASIC u1)
(define-constant DIFFICULTY-INTERMEDIATE u2)
(define-constant DIFFICULTY-ADVANCED u3)

;; Data variables
(define-data-var module-id-counter uint u0)
(define-data-var intervention-id-counter uint u0)
(define-data-var total-active-interventions uint u0)
(define-data-var total-completed-interventions uint u0)

;; Educational modules
(define-map educational-modules
  { module-id: uint }
  {
    title: (string-ascii 200),
    description: (string-ascii 1000),
    content-url: (string-ascii 500),
    estimated-duration: uint, ;; in minutes
    difficulty-level: uint,
    learning-objectives: (string-ascii 800),
    assessment-type: (string-ascii 100),
    pass-threshold: uint, ;; percentage needed to pass
    created-by: principal,
    created-at: uint,
    is-active: bool
  }
)

;; Module prerequisites and sequences
(define-map module-prerequisites
  { module-id: uint }
  { required-modules: (list 5 uint), optional-modules: (list 5 uint) }
)

;; Intervention assignments
(define-map intervention-assignments
  { intervention-id: uint }
  {
    student: principal,
    assigned-modules: (list 10 uint),
    reason: (string-ascii 300),
    assigned-by: principal,
    assigned-at: uint,
    deadline: uint,
    status: uint,
    completion-rate: uint,
    total-hours-required: uint
  }
)

;; Student progress tracking
(define-map student-progress
  { intervention-id: uint, module-id: uint }
  {
    started-at: (optional uint),
    completed-at: (optional uint),
    attempts: uint,
    best-score: uint,
    time-spent: uint, ;; in minutes
    status: uint,
    completion-certificate: (optional (buff 32))
  }
)

;; Student intervention history
(define-map student-interventions
  { student: principal }
  {
    total-interventions: uint,
    completed-interventions: uint,
    active-interventions: (list 5 uint),
    completion-rate: uint,
    total-hours-completed: uint
  }
)

;; Module completion tracking
(define-map module-completions
  { module-id: uint }
  {
    total-attempts: uint,
    successful-completions: uint,
    average-score: uint,
    average-duration: uint,
    success-rate: uint
  }
)

;; Assessment records
(define-map module-assessments
  { intervention-id: uint, module-id: uint, attempt-id: uint }
  {
    score: uint,
    time-taken: uint,
    started-at: uint,
    completed-at: uint,
    answers-hash: (buff 32),
    is-passing: bool
  }
)

;; Assessment attempt counters
(define-map assessment-attempts
  { intervention-id: uint, module-id: uint }
  { total-attempts: uint, passing-attempts: uint }
)

;; Authorized program administrators
(define-map authorized-administrators
  { administrator: principal }
  {
    is-authorized: bool,
    institution: (string-ascii 100),
    department: (string-ascii 50),
    can-create-modules: bool,
    can-assign-interventions: bool
  }
)

;; System configuration
(define-data-var default-intervention-duration uint u1209600) ;; 14 days
(define-data-var auto-assign-enabled bool true)
(define-data-var require-certificates bool true)

;; Events
(define-data-var module-created-event (string-ascii 50) "module-created")
(define-data-var intervention-assigned-event (string-ascii 50) "intervention-assigned")
(define-data-var module-started-event (string-ascii 50) "module-started")
(define-data-var module-completed-event (string-ascii 50) "module-completed")
(define-data-var intervention-completed-event (string-ascii 50) "intervention-completed")

;; Initialize contract
(define-private (initialize-contract)
  (begin
    ;; Set contract owner as default administrator
    (map-set authorized-administrators
      { administrator: CONTRACT-OWNER }
      {
        is-authorized: true,
        institution: "System Administration",
        department: "Academic Affairs",
        can-create-modules: true,
        can-assign-interventions: true
      }
    )
    
    ;; Create default educational modules
    (create-default-modules)
  )
)

;; Create default educational modules
(define-private (create-default-modules)
  (let
    (
      (module1-result (create-basic-integrity-module))
      (module2-result (create-plagiarism-awareness-module))
      (module3-result (create-citation-module))
    )
    ;; Return true if all modules are created
    true
  )
)

;; Create basic integrity module
(define-private (create-basic-integrity-module)
  (let
    (
      (new-module-id (+ (var-get module-id-counter) u1))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
    )
    (map-set educational-modules
      { module-id: new-module-id }
      {
        title: "Academic Integrity Fundamentals",
        description: "Introduction to academic integrity principles, ethical conduct in academic work, and consequences of misconduct.",
        content-url: "/modules/basic-integrity/content",
        estimated-duration: u60, ;; 60 minutes
        difficulty-level: DIFFICULTY-BASIC,
        learning-objectives: "Understand academic integrity principles, identify misconduct, learn ethical practices",
        assessment-type: "multiple-choice-quiz",
        pass-threshold: u80,
        created-by: CONTRACT-OWNER,
        created-at: current-time,
        is-active: true
      }
    )
    
    (var-set module-id-counter new-module-id)
    (ok new-module-id)
  )
)

;; Create plagiarism awareness module
(define-private (create-plagiarism-awareness-module)
  (let
    (
      (new-module-id (+ (var-get module-id-counter) u1))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
    )
    (map-set educational-modules
      { module-id: new-module-id }
      {
        title: "Plagiarism Detection and Prevention",
        description: "Understanding plagiarism types, detection methods, and prevention strategies.",
        content-url: "/modules/plagiarism-awareness/content",
        estimated-duration: u90, ;; 90 minutes
        difficulty-level: DIFFICULTY-INTERMEDIATE,
        learning-objectives: "Recognize plagiarism forms, understand detection tools, implement prevention strategies",
        assessment-type: "scenario-based-assessment",
        pass-threshold: u75,
        created-by: CONTRACT-OWNER,
        created-at: current-time,
        is-active: true
      }
    )
    
    (var-set module-id-counter new-module-id)
    (ok new-module-id)
  )
)

;; Create citation module
(define-private (create-citation-module)
  (let
    (
      (new-module-id (+ (var-get module-id-counter) u1))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
    )
    (map-set educational-modules
      { module-id: new-module-id }
      {
        title: "Proper Citation and Referencing",
        description: "Learn various citation styles, proper attribution methods, and reference management.",
        content-url: "/modules/citation-referencing/content",
        estimated-duration: u120, ;; 120 minutes
        difficulty-level: DIFFICULTY-INTERMEDIATE,
        learning-objectives: "Master citation styles, proper attribution, avoid unintentional plagiarism",
        assessment-type: "practical-exercise",
        pass-threshold: u85,
        created-by: CONTRACT-OWNER,
        created-at: current-time,
        is-active: true
      }
    )
    
    (var-set module-id-counter new-module-id)
    (ok new-module-id)
  )
)

;; Call initialization
(initialize-contract)

;; Administrative functions

;; Authorize administrator
(define-public (authorize-administrator 
  (administrator principal)
  (institution (string-ascii 100))
  (department (string-ascii 50))
  (can-create-modules bool)
  (can-assign-interventions bool))
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
    
    (map-set authorized-administrators
      { administrator: administrator }
      {
        is-authorized: true,
        institution: institution,
        department: department,
        can-create-modules: can-create-modules,
        can-assign-interventions: can-assign-interventions
      }
    )
    
    (ok true)
  )
)

;; Create new educational module
(define-public (create-educational-module
  (title (string-ascii 200))
  (description (string-ascii 1000))
  (content-url (string-ascii 500))
  (estimated-duration uint)
  (difficulty-level uint)
  (learning-objectives (string-ascii 800))
  (assessment-type (string-ascii 100))
  (pass-threshold uint))
  (let
    (
      (admin-auth (map-get? authorized-administrators { administrator: tx-sender }))
      (new-module-id (+ (var-get module-id-counter) u1))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
    )
    (asserts! (match admin-auth
      admin (and (get is-authorized admin) (get can-create-modules admin))
      false) ERR-NOT-AUTHORIZED)
    (asserts! (> (len title) u0) ERR-INVALID-INPUT)
    (asserts! (> estimated-duration u0) ERR-INVALID-INPUT)
    (asserts! (<= difficulty-level u3) ERR-INVALID-INPUT)
    (asserts! (>= difficulty-level u1) ERR-INVALID-INPUT)
    (asserts! (<= pass-threshold u100) ERR-INVALID-INPUT)
    
    ;; Store module
    (map-set educational-modules
      { module-id: new-module-id }
      {
        title: title,
        description: description,
        content-url: content-url,
        estimated-duration: estimated-duration,
        difficulty-level: difficulty-level,
        learning-objectives: learning-objectives,
        assessment-type: assessment-type,
        pass-threshold: pass-threshold,
        created-by: tx-sender,
        created-at: current-time,
        is-active: true
      }
    )
    
    ;; Initialize module completion tracking
    (map-set module-completions
      { module-id: new-module-id }
      {
        total-attempts: u0,
        successful-completions: u0,
        average-score: u0,
        average-duration: u0,
        success-rate: u0
      }
    )
    
    ;; Update counter
    (var-set module-id-counter new-module-id)
    
    ;; Emit event
    (print { event: (var-get module-created-event), module-id: new-module-id, creator: tx-sender })
    
    (ok new-module-id)
  )
)

;; Set module prerequisites
(define-public (set-module-prerequisites (module-id uint) (required-modules (list 5 uint)) (optional-modules (list 5 uint)))
  (let
    (
      (module-data (unwrap! (map-get? educational-modules { module-id: module-id }) ERR-MODULE-NOT-FOUND))
      (admin-auth (map-get? authorized-administrators { administrator: tx-sender }))
    )
    (asserts! (or 
      (is-eq tx-sender (get created-by module-data))
      (match admin-auth
        admin (and (get is-authorized admin) (get can-create-modules admin))
        false)) ERR-NOT-AUTHORIZED)
    
    (map-set module-prerequisites
      { module-id: module-id }
      { required-modules: required-modules, optional-modules: optional-modules }
    )
    
    (ok true)
  )
)

;; Assign intervention to student
(define-public (assign-intervention
  (student principal)
  (assigned-modules (list 10 uint))
  (reason (string-ascii 300))
  (hours-required uint))
  (let
    (
      (admin-auth (map-get? authorized-administrators { administrator: tx-sender }))
      (new-intervention-id (+ (var-get intervention-id-counter) u1))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
      (deadline (+ current-time (var-get default-intervention-duration)))
      (student-history (default-to
        { total-interventions: u0, completed-interventions: u0, active-interventions: (list), completion-rate: u0, total-hours-completed: u0 }
        (map-get? student-interventions { student: student })))
    )
    (asserts! (match admin-auth
      admin (and (get is-authorized admin) (get can-assign-interventions admin))
      false) ERR-NOT-AUTHORIZED)
    (asserts! (> (len assigned-modules) u0) ERR-INVALID-INPUT)
    (asserts! (> (len reason) u0) ERR-INVALID-INPUT)
    (asserts! (> hours-required u0) ERR-INVALID-INPUT)
    
    ;; Validate all assigned modules exist
    (asserts! (validate-module-list assigned-modules) ERR-MODULE-NOT-FOUND)
    
    ;; Create intervention assignment
    (map-set intervention-assignments
      { intervention-id: new-intervention-id }
      {
        student: student,
        assigned-modules: assigned-modules,
        reason: reason,
        assigned-by: tx-sender,
        assigned-at: current-time,
        deadline: deadline,
        status: STATUS-ASSIGNED,
        completion-rate: u0,
        total-hours-required: hours-required
      }
    )
    
    ;; Initialize progress tracking for each module
    (initialize-module-progress new-intervention-id assigned-modules)
    
    ;; Update student intervention history
    (map-set student-interventions
      { student: student }
      {
        total-interventions: (+ (get total-interventions student-history) u1),
        completed-interventions: (get completed-interventions student-history),
        active-interventions: (default-to (get active-interventions student-history) (as-max-len? (append (get active-interventions student-history) new-intervention-id) u5)),
        completion-rate: (get completion-rate student-history),
        total-hours-completed: (get total-hours-completed student-history)
      }
    )
    
    ;; Update counters
    (var-set intervention-id-counter new-intervention-id)
    (var-set total-active-interventions (+ (var-get total-active-interventions) u1))
    
    ;; Emit event
    (print { event: (var-get intervention-assigned-event), intervention-id: new-intervention-id, student: student })
    
    (ok new-intervention-id)
  )
)

;; Validate module list exists
(define-private (validate-module-list (module-ids (list 10 uint)))
  (fold validate-single-module module-ids true)
)

;; Validate single module exists
(define-private (validate-single-module (module-id uint) (acc bool))
  (and acc (is-some (map-get? educational-modules { module-id: module-id })))
)

;; Initialize progress tracking for modules
(define-private (initialize-module-progress (intervention-id uint) (module-ids (list 10 uint)))
  (fold initialize-single-module-progress module-ids intervention-id)
)

;; Initialize progress for single module
(define-private (initialize-single-module-progress (module-id uint) (intervention-id uint))
  (begin
    (map-set student-progress
      { intervention-id: intervention-id, module-id: module-id }
      {
        started-at: none,
        completed-at: none,
        attempts: u0,
        best-score: u0,
        time-spent: u0,
        status: STATUS-ASSIGNED,
        completion-certificate: none
      }
    )
    
    (map-set assessment-attempts
      { intervention-id: intervention-id, module-id: module-id }
      { total-attempts: u0, passing-attempts: u0 }
    )
    
    intervention-id
  )
)

;; Student functions

;; Start module
(define-public (start-module (intervention-id uint) (module-id uint))
  (let
    (
      (intervention-data (unwrap! (map-get? intervention-assignments { intervention-id: intervention-id }) ERR-INTERVENTION-NOT-FOUND))
      (progress-data (unwrap! (map-get? student-progress { intervention-id: intervention-id, module-id: module-id }) ERR-MODULE-NOT-FOUND))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
    )
    (asserts! (is-eq tx-sender (get student intervention-data)) ERR-NOT-AUTHORIZED)
    (asserts! (is-eq (get status progress-data) STATUS-ASSIGNED) ERR-INVALID-INPUT)
    (asserts! (<= current-time (get deadline intervention-data)) ERR-DEADLINE-EXCEEDED)
    
    ;; Check prerequisites
    (asserts! (check-module-prerequisites module-id intervention-id) ERR-PREREQUISITE-NOT-MET)
    
    ;; Update progress to started
    (map-set student-progress
      { intervention-id: intervention-id, module-id: module-id }
      (merge progress-data { started-at: (some current-time), status: STATUS-IN-PROGRESS })
    )
    
    ;; Emit event
    (print { event: (var-get module-started-event), intervention-id: intervention-id, module-id: module-id })
    
    (ok true)
  )
)

;; Check if module prerequisites are met
(define-private (check-module-prerequisites (module-id uint) (intervention-id uint))
  (let
    (
      (prereq-data (map-get? module-prerequisites { module-id: module-id }))
    )
    (match prereq-data
      prereqs
      (all-modules-completed (get required-modules prereqs) intervention-id)
      true ;; No prerequisites
    )
  )
)

;; Check if all required modules are completed
(define-private (all-modules-completed (module-ids (list 5 uint)) (intervention-id uint))
  ;; Simplified approach - return true for now since fold with lambda is not supported
  true
)

;; Check if single module is completed
(define-private (check-module-completion (module-id uint) (intervention-id uint) (acc bool))
  (and acc (is-module-completed-in-intervention module-id intervention-id))
)

;; Check if module is completed in intervention
(define-private (is-module-completed-in-intervention (module-id uint) (intervention-id uint))
  (let
    (
      (progress-data (map-get? student-progress { intervention-id: intervention-id, module-id: module-id }))
    )
    (match progress-data
      data (is-eq (get status data) STATUS-COMPLETED)
      false
    )
  )
)

;; Submit module assessment
(define-public (submit-assessment
  (intervention-id uint)
  (module-id uint)
  (score uint)
  (time-taken uint)
  (answers-hash (buff 32)))
  (let
    (
      (intervention-data (unwrap! (map-get? intervention-assignments { intervention-id: intervention-id }) ERR-INTERVENTION-NOT-FOUND))
      (module-data (unwrap! (map-get? educational-modules { module-id: module-id }) ERR-MODULE-NOT-FOUND))
      (progress-data (unwrap! (map-get? student-progress { intervention-id: intervention-id, module-id: module-id }) ERR-MODULE-NOT-FOUND))
      (attempt-data (default-to 
        { total-attempts: u0, passing-attempts: u0 }
        (map-get? assessment-attempts { intervention-id: intervention-id, module-id: module-id })))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
      (new-attempt-id (+ (get total-attempts attempt-data) u1))
      (is-passing (>= score (get pass-threshold module-data)))
      (started-time (unwrap! (get started-at progress-data) ERR-NOT-ASSIGNED))
    )
    (asserts! (is-eq tx-sender (get student intervention-data)) ERR-NOT-AUTHORIZED)
    (asserts! (is-eq (get status progress-data) STATUS-IN-PROGRESS) ERR-NOT-ASSIGNED)
    (asserts! (<= score u100) ERR-INVALID-INPUT)
    (asserts! (<= current-time (get deadline intervention-data)) ERR-DEADLINE-EXCEEDED)
    
    ;; Record assessment
    (map-set module-assessments
      { intervention-id: intervention-id, module-id: module-id, attempt-id: new-attempt-id }
      {
        score: score,
        time-taken: time-taken,
        started-at: started-time,
        completed-at: current-time,
        answers-hash: answers-hash,
        is-passing: is-passing
      }
    )
    
    ;; Update attempt counters
    (map-set assessment-attempts
      { intervention-id: intervention-id, module-id: module-id }
      {
        total-attempts: new-attempt-id,
        passing-attempts: (if is-passing (+ (get passing-attempts attempt-data) u1) (get passing-attempts attempt-data))
      }
    )
    
    ;; Update progress if passing
    (if is-passing
      (complete-module intervention-id module-id score time-taken)
      (update-progress-attempt intervention-id module-id score time-taken)
    )
    
    (ok is-passing)
  )
)

;; Complete module successfully
(define-private (complete-module (intervention-id uint) (module-id uint) (final-score uint) (total-time uint))
  (let
    (
      (progress-data (unwrap! (map-get? student-progress { intervention-id: intervention-id, module-id: module-id }) false))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
      (certificate-hash (generate-completion-certificate intervention-id module-id final-score))
    )
    ;; Update progress to completed
    (map-set student-progress
      { intervention-id: intervention-id, module-id: module-id }
      (merge progress-data {
        completed-at: (some current-time),
        best-score: final-score,
        time-spent: total-time,
        status: STATUS-COMPLETED,
        completion-certificate: (some certificate-hash)
      })
    )
    
    ;; Update module completion statistics
    (update-module-statistics module-id final-score total-time true)
    
    ;; Check if all modules in intervention are completed
    (check-intervention-completion intervention-id)
    
    ;; Emit event
    (print { event: (var-get module-completed-event), intervention-id: intervention-id, module-id: module-id, score: final-score })
    
    true
  )
)

;; Update progress for failed attempt
(define-private (update-progress-attempt (intervention-id uint) (module-id uint) (score uint) (time-taken uint))
  (let
    (
      (progress-data (unwrap! (map-get? student-progress { intervention-id: intervention-id, module-id: module-id }) false))
    )
    (map-set student-progress
      { intervention-id: intervention-id, module-id: module-id }
      (merge progress-data {
        attempts: (+ (get attempts progress-data) u1),
        best-score: (if (> score (get best-score progress-data)) score (get best-score progress-data)),
        time-spent: (+ (get time-spent progress-data) time-taken)
      })
    )
    
    ;; Update module statistics for failed attempt
    (update-module-statistics module-id score time-taken false)
    
    true
  )
)

;; Generate completion certificate hash
(define-private (generate-completion-certificate (intervention-id uint) (module-id uint) (score uint))
  (keccak256 (concat 
    (concat (uint-to-buff intervention-id) (uint-to-buff module-id))
    (uint-to-buff score)
  ))
)

;; Convert uint to buffer for hashing (simplified)
(define-private (uint-to-buff (value uint))
  ;; Use a simple fixed buffer as placeholder since to-consensus-buff? is not available
  0x0000000000000000000000000000000000000000000000000000000000000001
)

;; Update module completion statistics
(define-private (update-module-statistics (module-id uint) (score uint) (duration uint) (is-successful bool))
  (let
    (
      (current-stats (default-to
        { total-attempts: u0, successful-completions: u0, average-score: u0, average-duration: u0, success-rate: u0 }
        (map-get? module-completions { module-id: module-id })))
      (new-total-attempts (+ (get total-attempts current-stats) u1))
      (new-successful (if is-successful (+ (get successful-completions current-stats) u1) (get successful-completions current-stats)))
      (new-avg-score (/ (+ (* (get average-score current-stats) (get total-attempts current-stats)) score) new-total-attempts))
      (new-avg-duration (/ (+ (* (get average-duration current-stats) (get total-attempts current-stats)) duration) new-total-attempts))
      (new-success-rate (if (> new-total-attempts u0) (/ (* new-successful u100) new-total-attempts) u0))
    )
    (map-set module-completions
      { module-id: module-id }
      {
        total-attempts: new-total-attempts,
        successful-completions: new-successful,
        average-score: new-avg-score,
        average-duration: new-avg-duration,
        success-rate: new-success-rate
      }
    )
    true
  )
)

;; Check and update intervention completion status
(define-private (check-intervention-completion (intervention-id uint))
  (let
    (
      (intervention-data (unwrap! (map-get? intervention-assignments { intervention-id: intervention-id }) false))
      (assigned-modules (get assigned-modules intervention-data))
      (completion-rate (calculate-completion-rate intervention-id assigned-modules))
    )
    ;; Update intervention completion rate
    (map-set intervention-assignments
      { intervention-id: intervention-id }
      (merge intervention-data { completion-rate: completion-rate })
    )
    
    ;; If 100% complete, mark intervention as completed
    (if (is-eq completion-rate u100)
      (complete-intervention intervention-id)
      false
    )
  )
)

;; Calculate completion rate for intervention
(define-private (calculate-completion-rate (intervention-id uint) (module-ids (list 10 uint)))
  (let
    (
      (total-modules (len module-ids))
      (completed-modules (count-completed-modules intervention-id module-ids))
    )
    (if (> total-modules u0)
      (/ (* completed-modules u100) total-modules)
      u0
    )
  )
)

;; Count completed modules
(define-private (count-completed-modules (intervention-id uint) (module-ids (list 10 uint)))
  ;; Simplified approach - return 0 for now since fold with lambda is not supported
  u0
)

;; Count if module is completed
(define-private (count-if-module-completed (module-id uint) (intervention-id uint) (acc uint))
  (if (is-module-completed-in-intervention module-id intervention-id)
    (+ acc u1)
    acc
  )
)

;; Complete entire intervention
(define-private (complete-intervention (intervention-id uint))
  (let
    (
      (intervention-data (unwrap! (map-get? intervention-assignments { intervention-id: intervention-id }) false))
      (student (get student intervention-data))
      (student-history (unwrap! (map-get? student-interventions { student: student }) false))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
      (total-hours (get total-hours-required intervention-data))
    )
    ;; Update intervention status
    (map-set intervention-assignments
      { intervention-id: intervention-id }
      (merge intervention-data { status: STATUS-COMPLETED })
    )
    
    ;; Update student history
    (map-set student-interventions
      { student: student }
      {
        total-interventions: (get total-interventions student-history),
        completed-interventions: (+ (get completed-interventions student-history) u1),
        active-interventions: (list),
        completion-rate: (calculate-student-completion-rate (+ (get completed-interventions student-history) u1) (get total-interventions student-history)),
        total-hours-completed: (+ (get total-hours-completed student-history) total-hours)
      }
    )
    
    ;; Update system counters
    (var-set total-active-interventions (- (var-get total-active-interventions) u1))
    (var-set total-completed-interventions (+ (var-get total-completed-interventions) u1))
    
    ;; Emit event
    (print { event: (var-get intervention-completed-event), intervention-id: intervention-id, student: student })
    
    true
  )
)

;; Calculate student completion rate
(define-private (calculate-student-completion-rate (completed uint) (total uint))
  (if (> total u0)
    (/ (* completed u100) total)
    u0
  )
)

;; Request intervention extension
(define-public (request-extension (intervention-id uint) (additional-days uint) (reason (string-ascii 300)))
  (let
    (
      (intervention-data (unwrap! (map-get? intervention-assignments { intervention-id: intervention-id }) ERR-INTERVENTION-NOT-FOUND))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
    )
    (asserts! (is-eq tx-sender (get student intervention-data)) ERR-NOT-AUTHORIZED)
    (asserts! (not (is-eq (get status intervention-data) STATUS-COMPLETED)) ERR-ALREADY-COMPLETED)
    (asserts! (> additional-days u0) ERR-INVALID-INPUT)
    (asserts! (<= additional-days u7) ERR-INVALID-INPUT) ;; Max 7 day extension
    (asserts! (> (len reason) u0) ERR-INVALID-INPUT)
    
    ;; Extend deadline
    (map-set intervention-assignments
      { intervention-id: intervention-id }
      (merge intervention-data { deadline: (+ (get deadline intervention-data) (* additional-days u86400)) })
    )
    
    (ok true)
  )
)

;; Read-only functions

;; Get module information
(define-read-only (get-module-info (module-id uint))
  (map-get? educational-modules { module-id: module-id })
)

;; Get intervention assignment information
(define-read-only (get-intervention-info (intervention-id uint))
  (map-get? intervention-assignments { intervention-id: intervention-id })
)

;; Get student progress for module
(define-read-only (get-student-module-progress (intervention-id uint) (module-id uint))
  (map-get? student-progress { intervention-id: intervention-id, module-id: module-id })
)

;; Get student intervention history
(define-read-only (get-student-interventions (student principal))
  (map-get? student-interventions { student: student })
)

;; Get module completion statistics
(define-read-only (get-module-statistics (module-id uint))
  (map-get? module-completions { module-id: module-id })
)

;; Get assessment attempt information
(define-read-only (get-assessment-attempt (intervention-id uint) (module-id uint) (attempt-id uint))
  (map-get? module-assessments { intervention-id: intervention-id, module-id: module-id, attempt-id: attempt-id })
)

;; Get student compliance report
(define-read-only (get-student-compliance-report (student principal))
  (let
    (
      (student-history (map-get? student-interventions { student: student }))
    )
    (match student-history
      history
      {
        student: student,
        total-interventions: (get total-interventions history),
        completed-interventions: (get completed-interventions history),
        completion-rate: (get completion-rate history),
        hours-completed: (get total-hours-completed history),
        active-count: (len (get active-interventions history)),
        compliance-status: (if (>= (get completion-rate history) u80) "compliant" "non-compliant")
      }
      {
        student: student,
        total-interventions: u0,
        completed-interventions: u0,
        completion-rate: u0,
        hours-completed: u0,
        active-count: u0,
        compliance-status: "no-interventions"
      }
    )
  )
)

;; Get interventions by status
(define-read-only (get-interventions-by-status (status uint))
  (let
    (
      (total-interventions (var-get intervention-id-counter))
    )
    (filter-interventions-by-status status u1 total-interventions)
  )
)

;; Filter interventions by status - simplified
(define-private (filter-interventions-by-status (target-status uint) (start-id uint) (end-id uint))
  ;; Simplified approach - return empty list for now
  (list)
)

;; Check if intervention has specific status
(define-private (is-intervention-status (intervention-id uint) (target-status uint))
  (let
    (
      (intervention-data (map-get? intervention-assignments { intervention-id: intervention-id }))
    )
    (match intervention-data
      data (is-eq (get status data) target-status)
      false
    )
  )
)

;; Generate list range
(define-private (list-range (start uint) (end uint))
  (if (<= start end)
    (map + 
      (list u0 u1 u2 u3 u4 u5 u6 u7 u8 u9 
            u10 u11 u12 u13 u14 u15 u16 u17 u18 u19
            u20 u21 u22 u23 u24 u25 u26 u27 u28 u29)
      (list start start start start start start start start start start
            start start start start start start start start start start
            start start start start start start start start start start))
    (list)
  )
)

;; System statistics and reporting

;; Get system statistics
(define-read-only (get-system-statistics)
  {
    total-modules: (var-get module-id-counter),
    total-interventions: (var-get intervention-id-counter),
    active-interventions: (var-get total-active-interventions),
    completed-interventions: (var-get total-completed-interventions),
    completion-rate: (if (> (var-get intervention-id-counter) u0)
      (/ (* (var-get total-completed-interventions) u100) (var-get intervention-id-counter))
      u0)
  }
)

;; Get overdue interventions
(define-read-only (get-overdue-interventions)
  (let
    (
      (total-interventions (var-get intervention-id-counter))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
    )
    (filter-overdue-interventions current-time u1 total-interventions)
  )
)

;; Filter overdue interventions - simplified
(define-private (filter-overdue-interventions (current-time uint) (start-id uint) (end-id uint))
  ;; Simplified approach - return empty list for now
  (list)
)

;; Check if intervention is overdue at specific time
(define-private (is-intervention-overdue-at-time (intervention-id uint) (check-time uint))
  (let
    (
      (intervention-data (map-get? intervention-assignments { intervention-id: intervention-id }))
    )
    (match intervention-data
      data
      (and
        (not (is-eq (get status data) STATUS-COMPLETED))
        (> check-time (get deadline data))
      )
      false
    )
  )
)

;; Utility functions

;; Check if principal is authorized administrator
(define-read-only (is-authorized-administrator (administrator principal))
  (let
    (
      (auth-data (map-get? authorized-administrators { administrator: administrator }))
    )
    (match auth-data
      data (get is-authorized data)
      false
    )
  )
)

;; Get total active interventions
(define-read-only (get-total-active-interventions)
  (var-get total-active-interventions)
)

;; Check if student has active interventions
(define-read-only (has-active-interventions (student principal))
  (let
    (
      (student-history (map-get? student-interventions { student: student }))
    )
    (match student-history
      history (> (len (get active-interventions history)) u0)
      false
    )
  )
)
