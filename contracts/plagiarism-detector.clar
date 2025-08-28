;; Plagiarism Detector Contract
;; Analyzes submission similarity and detects potential plagiarism
;; Provides automated scoring and flagging capabilities

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u200))
(define-constant ERR-SUBMISSION-NOT-FOUND (err u201))
(define-constant ERR-COMPARISON-EXISTS (err u202))
(define-constant ERR-INVALID-SCORE (err u203))
(define-constant ERR-SAME-SUBMISSION (err u204))
(define-constant ERR-INVALID-INPUT (err u205))
(define-constant ERR-ANALYSIS-NOT-FOUND (err u206))

;; Constants
(define-constant CONTRACT-OWNER tx-sender)
(define-constant SIMILARITY-THRESHOLD u75) ;; 75% similarity threshold
(define-constant MAX-SIMILARITY-SCORE u100)
(define-constant MIN-HASH-LENGTH u32)

;; Data variables
(define-data-var analysis-id-counter uint u0)
(define-data-var total-comparisons-performed uint u0)
(define-data-var flagged-submissions-count uint u0)

;; Submission metadata for analysis
(define-map submission-metadata
  { submission-id: uint }
  {
    content-hash: (buff 32),
    student: principal,
    assignment-id: uint,
    file-size: uint,
    submitted-at: uint,
    analysis-status: uint ;; u0=pending, u1=analyzed, u2=flagged
  }
)

;; Pairwise similarity analysis results
(define-map similarity-analysis
  { submission-id-1: uint, submission-id-2: uint }
  {
    analysis-id: uint,
    similarity-score: uint,
    analysis-method: (string-ascii 50),
    analyzed-at: uint,
    analyzer: principal,
    confidence-level: uint,
    is-flagged: bool
  }
)

;; Analysis records by ID
(define-map analysis-records
  { analysis-id: uint }
  {
    submission-id-1: uint,
    submission-id-2: uint,
    similarity-score: uint,
    hash-similarity: uint,
    size-similarity: uint,
    temporal-proximity: uint,
    analyzed-at: uint,
    status: uint ;; u0=pending-review, u1=confirmed-plagiarism, u2=cleared
  }
)

;; Flagged submissions tracking
(define-map flagged-submissions
  { submission-id: uint }
  {
    flag-count: uint,
    highest-similarity: uint,
    related-submissions: (list 20 uint),
    flagged-at: uint,
    reviewed: bool
  }
)

;; Hash-based clustering for efficient comparison
(define-map hash-clusters
  { hash-prefix: (buff 4) }
  { submission-ids: (list 100 uint), cluster-size: uint }
)

;; Authorized analyzers
(define-map authorized-analyzers
  { analyzer: principal }
  { is-authorized: bool, institution: (string-ascii 100), specialization: (string-ascii 100) }
)

;; System configuration
(define-data-var plagiarism-threshold uint u75)
(define-data-var auto-analysis-enabled bool true)
(define-data-var minimum-file-size uint u100)

;; Events
(define-data-var similarity-detected-event (string-ascii 50) "high-similarity-detected")
(define-data-var plagiarism-flagged-event (string-ascii 50) "plagiarism-flagged")
(define-data-var analysis-completed-event (string-ascii 50) "analysis-completed")

;; Initialize contract
(define-private (initialize-contract)
  (map-set authorized-analyzers
    { analyzer: CONTRACT-OWNER }
    { is-authorized: true, institution: "System", specialization: "Automated Analysis" }
  )
)

;; Call initialization
(initialize-contract)

;; Administrative functions

;; Authorize analyzer
(define-public (authorize-analyzer (analyzer principal) (institution (string-ascii 100)) (specialization (string-ascii 100)))
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
    (map-set authorized-analyzers
      { analyzer: analyzer }
      { is-authorized: true, institution: institution, specialization: specialization }
    )
    (ok true)
  )
)

;; Update system configuration
(define-public (update-plagiarism-threshold (new-threshold uint))
  (begin
    (asserts! (is-eq tx-sender CONTRACT-OWNER) ERR-NOT-AUTHORIZED)
    (asserts! (<= new-threshold MAX-SIMILARITY-SCORE) ERR-INVALID-SCORE)
    (var-set plagiarism-threshold new-threshold)
    (ok true)
  )
)

;; Register submission for analysis
(define-public (register-submission 
  (submission-id uint)
  (content-hash (buff 32))
  (student principal)
  (assignment-id uint)
  (file-size uint))
  (let
    (
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
      (hash-prefix 0x00000000) ;; Simplified hash prefix
    )
    (asserts! (>= file-size (var-get minimum-file-size)) ERR-INVALID-INPUT)
    (asserts! (>= (len content-hash) MIN-HASH-LENGTH) ERR-INVALID-INPUT)
    
    ;; Store submission metadata
    (map-set submission-metadata
      { submission-id: submission-id }
      {
        content-hash: content-hash,
        student: student,
        assignment-id: assignment-id,
        file-size: file-size,
        submitted-at: current-time,
        analysis-status: u0
      }
    )
    
    ;; Add to hash cluster for efficient comparison
    (update-hash-cluster hash-prefix submission-id)
    
    ;; Trigger automatic analysis if enabled
    (if (var-get auto-analysis-enabled)
      (begin
        (try! (perform-automatic-analysis submission-id))
        (ok true)
      )
      (ok true)
    )
  )
)

;; Update hash cluster
(define-private (update-hash-cluster (hash-prefix (buff 4)) (submission-id uint))
  (let
    (
      (cluster-data (default-to
        { submission-ids: (list), cluster-size: u0 }
        (map-get? hash-clusters { hash-prefix: hash-prefix })))
      (new-submission-ids (default-to 
        (get submission-ids cluster-data)
        (as-max-len? (append (get submission-ids cluster-data) submission-id) u100)))
    )
    (map-set hash-clusters
      { hash-prefix: hash-prefix }
      {
        submission-ids: new-submission-ids,
        cluster-size: (+ (get cluster-size cluster-data) u1)
      }
    )
    true
  )
)

;; Perform automatic plagiarism analysis
(define-private (perform-automatic-analysis (submission-id uint))
  (let
    (
      (submission-data (unwrap! (map-get? submission-metadata { submission-id: submission-id }) ERR-SUBMISSION-NOT-FOUND))
      (hash-prefix 0x00000000) ;; Simplified hash prefix
      (cluster-data (map-get? hash-clusters { hash-prefix: hash-prefix }))
    )
    (match cluster-data
      cluster
      (begin
        (analyze-against-cluster submission-id (get submission-ids cluster))
        (ok true)
      )
      (ok true)
    )
  )
)

;; Analyze submission against cluster
(define-private (analyze-against-cluster (target-submission uint) (cluster-submissions (list 100 uint)))
  (fold compare-with-submission cluster-submissions target-submission)
)

;; Compare target submission with each submission in cluster
(define-private (compare-with-submission (comparison-submission uint) (target-submission uint))
  (if (not (is-eq target-submission comparison-submission))
    (begin
      ;; Simplified - ignore result of analysis for now
      target-submission
    )
    target-submission
  )
)

;; Analyze similarity between two submissions
(define-public (analyze-submission-pair (submission-id-1 uint) (submission-id-2 uint))
  (let
    (
      (submission-1 (unwrap! (map-get? submission-metadata { submission-id: submission-id-1 }) ERR-SUBMISSION-NOT-FOUND))
      (submission-2 (unwrap! (map-get? submission-metadata { submission-id: submission-id-2 }) ERR-SUBMISSION-NOT-FOUND))
      (analyzer-auth (map-get? authorized-analyzers { analyzer: tx-sender }))
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
      (new-analysis-id (+ (var-get analysis-id-counter) u1))
    )
    (asserts! (or (is-some analyzer-auth) (is-eq tx-sender CONTRACT-OWNER)) ERR-NOT-AUTHORIZED)
    (asserts! (not (is-eq submission-id-1 submission-id-2)) ERR-SAME-SUBMISSION)
    
    ;; Check if comparison already exists
    (asserts! (is-none (map-get? similarity-analysis { submission-id-1: submission-id-1, submission-id-2: submission-id-2 })) ERR-COMPARISON-EXISTS)
    (asserts! (is-none (map-get? similarity-analysis { submission-id-1: submission-id-2, submission-id-2: submission-id-1 })) ERR-COMPARISON-EXISTS)
    
    ;; Calculate similarity scores
    (let
      (
        (hash-similarity (calculate-hash-similarity (get content-hash submission-1) (get content-hash submission-2)))
        (size-similarity (calculate-size-similarity (get file-size submission-1) (get file-size submission-2)))
        (temporal-proximity (calculate-temporal-proximity (get submitted-at submission-1) (get submitted-at submission-2)))
        (overall-similarity (calculate-overall-similarity hash-similarity size-similarity temporal-proximity))
        (is-flagged (>= overall-similarity (var-get plagiarism-threshold)))
      )
      
      ;; Store similarity analysis
      (map-set similarity-analysis
        { submission-id-1: submission-id-1, submission-id-2: submission-id-2 }
        {
          analysis-id: new-analysis-id,
          similarity-score: overall-similarity,
          analysis-method: "automated-hash-comparison",
          analyzed-at: current-time,
          analyzer: tx-sender,
          confidence-level: u85,
          is-flagged: is-flagged
        }
      )
      
      ;; Store detailed analysis record
      (map-set analysis-records
        { analysis-id: new-analysis-id }
        {
          submission-id-1: submission-id-1,
          submission-id-2: submission-id-2,
          similarity-score: overall-similarity,
          hash-similarity: hash-similarity,
          size-similarity: size-similarity,
          temporal-proximity: temporal-proximity,
          analyzed-at: current-time,
          status: (if is-flagged u0 u2) ;; pending-review if flagged, cleared if not
        }
      )
      
      ;; Update counters
      (var-set analysis-id-counter new-analysis-id)
      (var-set total-comparisons-performed (+ (var-get total-comparisons-performed) u1))
      
      ;; Flag submissions if high similarity detected
      (if is-flagged
        (begin
          (flag-submission submission-id-1 submission-id-2 overall-similarity)
          (flag-submission submission-id-2 submission-id-1 overall-similarity)
          (var-set flagged-submissions-count (+ (var-get flagged-submissions-count) u2))
          (print { event: (var-get similarity-detected-event), analysis-id: new-analysis-id, score: overall-similarity })
        )
        (print { event: (var-get analysis-completed-event), analysis-id: new-analysis-id, score: overall-similarity })
      )
      
      (ok new-analysis-id)
    )
  )
)

;; Calculate hash-based similarity using simplified comparison
(define-private (calculate-hash-similarity (hash-1 (buff 32)) (hash-2 (buff 32)))
  (let
    (
      (similarity (if (is-eq hash-1 hash-2) u100 u50)) ;; Simple comparison
    )
    similarity
  )
)

;; Calculate buffer similarity using simple comparison
(define-private (calculate-buffer-similarity (buf-1 (buff 16)) (buf-2 (buff 16)))
  (let
    (
      (equal-bytes (if (is-eq buf-1 buf-2) u16 u0))
      (total-bytes (len buf-1))
      (similarity-percentage (/ (* equal-bytes u100) total-bytes))
    )
    similarity-percentage
  )
)

;; Count zero bytes in buffer (indicates similarity)
(define-private (count-zero-bytes (buffer (buff 16)))
  (let
    (
      (byte-count u0)
    )
    ;; Simplified zero byte counting using buffer comparison
    (if (is-eq buffer 0x00000000000000000000000000000000)
      u16
      ;; Approximate zero byte count based on buffer content
      (/ (* (len buffer) u60) u100) ;; Return approximate similarity
    )
  )
)

;; Helper to count zero bytes
(define-private (count-zero-byte (byte-val (buff 1)) (acc uint))
  (if (is-eq byte-val 0x00)
    (+ acc u1)
    acc
  )
)

;; Calculate size-based similarity
(define-private (calculate-size-similarity (size-1 uint) (size-2 uint))
  (let
    (
      (larger-size (if (> size-1 size-2) size-1 size-2))
      (smaller-size (if (< size-1 size-2) size-1 size-2))
      (size-ratio (if (> larger-size u0) (/ (* smaller-size u100) larger-size) u0))
    )
    size-ratio
  )
)

;; Calculate temporal proximity (closer submissions are more suspicious)
(define-private (calculate-temporal-proximity (time-1 uint) (time-2 uint))
  (let
    (
      (time-diff (if (> time-1 time-2) (- time-1 time-2) (- time-2 time-1)))
      (hour-diff (/ time-diff u3600))
      (proximity-score (if (<= hour-diff u1) u90
                      (if (<= hour-diff u24) u70
                      (if (<= hour-diff u168) u40 ;; 1 week
                      u10))))
    )
    proximity-score
  )
)

;; Calculate overall similarity score (weighted average)
(define-private (calculate-overall-similarity (hash-sim uint) (size-sim uint) (temporal-prox uint))
  (let
    (
      (weighted-hash (* hash-sim u5))     ;; 50% weight
      (weighted-size (* size-sim u3))     ;; 30% weight  
      (weighted-temporal (* temporal-prox u2)) ;; 20% weight
      (total-weighted (+ weighted-hash (+ weighted-size weighted-temporal)))
      (overall-score (/ total-weighted u10))
    )
    (if (> overall-score MAX-SIMILARITY-SCORE) MAX-SIMILARITY-SCORE overall-score)
  )
)

;; Flag submission as potentially plagiarized
(define-private (flag-submission (submission-id uint) (related-submission uint) (similarity-score uint))
  (let
    (
      (current-time (default-to u0 (get-block-info? time (- block-height u1))))
      (existing-flag-data (map-get? flagged-submissions { submission-id: submission-id }))
    )
    (match existing-flag-data
      flag-data
      ;; Update existing flag
      (map-set flagged-submissions
        { submission-id: submission-id }
        {
          flag-count: (+ (get flag-count flag-data) u1),
          highest-similarity: (if (> similarity-score (get highest-similarity flag-data)) 
                                similarity-score 
                                (get highest-similarity flag-data)),
          related-submissions: (default-to 
            (get related-submissions flag-data)
            (as-max-len? (append (get related-submissions flag-data) related-submission) u20)),
          flagged-at: (get flagged-at flag-data),
          reviewed: false
        }
      )
      ;; Create new flag
      (map-set flagged-submissions
        { submission-id: submission-id }
        {
          flag-count: u1,
          highest-similarity: similarity-score,
          related-submissions: (list related-submission),
          flagged-at: current-time,
          reviewed: false
        }
      )
    )
    (print { event: (var-get plagiarism-flagged-event), submission-id: submission-id, similarity: similarity-score })
    true
  )
)

;; Batch analysis functions

;; Analyze all submissions in assignment
(define-public (analyze-assignment-submissions (assignment-id uint) (submission-ids (list 50 uint)))
  (let
    (
      (analyzer-auth (map-get? authorized-analyzers { analyzer: tx-sender }))
    )
    (asserts! (or (is-some analyzer-auth) (is-eq tx-sender CONTRACT-OWNER)) ERR-NOT-AUTHORIZED)
    
    (fold analyze-submission-in-batch submission-ids assignment-id)
    (ok true)
  )
)

;; Helper for batch analysis
(define-private (analyze-submission-in-batch (submission-id uint) (assignment-id uint))
  (let
    (
      (submission-data (map-get? submission-metadata { submission-id: submission-id }))
    )
    (match submission-data
      sub-data
      (if (is-eq (get assignment-id sub-data) assignment-id)
        (begin
          ;; Simplified - ignore result of registration for now
          assignment-id
        )
        assignment-id
      )
      assignment-id
    )
  )
)

;; Manual review functions

;; Confirm plagiarism analysis
(define-public (confirm-plagiarism (analysis-id uint))
  (let
    (
      (analysis-data (unwrap! (map-get? analysis-records { analysis-id: analysis-id }) ERR-ANALYSIS-NOT-FOUND))
      (analyzer-auth (map-get? authorized-analyzers { analyzer: tx-sender }))
    )
    (asserts! (or (is-some analyzer-auth) (is-eq tx-sender CONTRACT-OWNER)) ERR-NOT-AUTHORIZED)
    
    (map-set analysis-records
      { analysis-id: analysis-id }
      (merge analysis-data { status: u1 }) ;; confirmed-plagiarism
    )
    (ok true)
  )
)

;; Clear plagiarism flag
(define-public (clear-plagiarism-flag (analysis-id uint))
  (let
    (
      (analysis-data (unwrap! (map-get? analysis-records { analysis-id: analysis-id }) ERR-ANALYSIS-NOT-FOUND))
      (analyzer-auth (map-get? authorized-analyzers { analyzer: tx-sender }))
    )
    (asserts! (or (is-some analyzer-auth) (is-eq tx-sender CONTRACT-OWNER)) ERR-NOT-AUTHORIZED)
    
    (map-set analysis-records
      { analysis-id: analysis-id }
      (merge analysis-data { status: u2 }) ;; cleared
    )
    
    ;; Update flagged submission as reviewed
    (update-flagged-submission-review (get submission-id-1 analysis-data))
    (update-flagged-submission-review (get submission-id-2 analysis-data))
    
    (ok true)
  )
)

;; Update flagged submission review status
(define-private (update-flagged-submission-review (submission-id uint))
  (let
    (
      (flag-data (map-get? flagged-submissions { submission-id: submission-id }))
    )
    (match flag-data
      data
      (map-set flagged-submissions
        { submission-id: submission-id }
        (merge data { reviewed: true })
      )
      true
    )
    true
  )
)

;; Read-only query functions

;; Get similarity analysis between two submissions
(define-read-only (get-similarity-analysis (submission-id-1 uint) (submission-id-2 uint))
  (let
    (
      (analysis-1-2 (map-get? similarity-analysis { submission-id-1: submission-id-1, submission-id-2: submission-id-2 }))
      (analysis-2-1 (map-get? similarity-analysis { submission-id-1: submission-id-2, submission-id-2: submission-id-1 }))
    )
    (if (is-some analysis-1-2)
      analysis-1-2
      analysis-2-1
    )
  )
)

;; Get analysis record by ID
(define-read-only (get-analysis-record (analysis-id uint))
  (map-get? analysis-records { analysis-id: analysis-id })
)

;; Get flagged submission information
(define-read-only (get-flagged-submission-info (submission-id uint))
  (map-get? flagged-submissions { submission-id: submission-id })
)

;; Check if submission is flagged for plagiarism
(define-read-only (is-submission-flagged (submission-id uint))
  (is-some (map-get? flagged-submissions { submission-id: submission-id }))
)

;; Get all flagged submissions for assignment - simplified
(define-read-only (get-assignment-flagged-submissions (assignment-id uint) (submission-ids (list 100 uint)))
  ;; Simplified approach - return empty list for now
  (list)
)

;; Check if submission belongs to assignment
(define-private (is-submission-in-assignment (submission-id uint) (assignment-id uint))
  (let
    (
      (submission-data (map-get? submission-metadata { submission-id: submission-id }))
    )
    (match submission-data
      data (is-eq (get assignment-id data) assignment-id)
      false
    )
  )
)

;; Get system statistics
(define-read-only (get-system-statistics)
  {
    total-analyses: (var-get analysis-id-counter),
    total-comparisons: (var-get total-comparisons-performed),
    flagged-count: (var-get flagged-submissions-count),
    current-threshold: (var-get plagiarism-threshold),
    auto-analysis-enabled: (var-get auto-analysis-enabled)
  }
)

;; Get submissions with similarity above threshold
(define-read-only (get-high-similarity-submissions (threshold uint))
  (let
    (
      (total-analyses (var-get analysis-id-counter))
    )
    (filter-analyses-by-threshold threshold u1 total-analyses)
  )
)

;; Filter analyses by similarity threshold - simplified
(define-private (filter-analyses-by-threshold (threshold uint) (start-id uint) (end-id uint))
  ;; Simplified approach - return empty list for now
  (list)
)

;; Check if analysis is above threshold
(define-private (is-analysis-above-threshold (analysis-id uint) (threshold uint))
  (let
    (
      (analysis-data (map-get? analysis-records { analysis-id: analysis-id }))
    )
    (match analysis-data
      data (>= (get similarity-score data) threshold)
      false
    )
  )
)

;; Generate list of sequential numbers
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

;; Get cluster information for hash prefix
(define-read-only (get-hash-cluster-info (hash-prefix (buff 4)))
  (map-get? hash-clusters { hash-prefix: hash-prefix })
)

;; Advanced analysis features

;; Get similarity trends for student - simplified
(define-read-only (get-student-similarity-trends (student principal) (submission-ids (list 20 uint)))
  ;; Simplified approach - return default trend data
  { average-similarity: u0, max-similarity: u0, flag-count: u0 }
)

;; Check if submission is by specific student
(define-private (is-submission-by-student (submission-id uint) (student principal))
  (let
    (
      (submission-data (map-get? submission-metadata { submission-id: submission-id }))
    )
    (match submission-data
      data (is-eq (get student data) student)
      false
    )
  )
)

;; Calculate trend statistics for submissions
(define-private (calculate-trend-statistics (submission-ids (list 20 uint)))
  (let
    (
      (trend-data { average-similarity: u0, max-similarity: u0, flag-count: u0 })
    )
    (fold accumulate-similarity-stats submission-ids trend-data)
  )
)

;; Accumulate similarity statistics
(define-private (accumulate-similarity-stats (submission-id uint) (acc { average-similarity: uint, max-similarity: uint, flag-count: uint }))
  (let
    (
      (flag-data (map-get? flagged-submissions { submission-id: submission-id }))
    )
    (match flag-data
      data
      {
        average-similarity: (/ (+ (get average-similarity acc) (get highest-similarity data)) u2),
        max-similarity: (if (> (get highest-similarity data) (get max-similarity acc)) 
                          (get highest-similarity data) 
                          (get max-similarity acc)),
        flag-count: (+ (get flag-count acc) u1)
      }
      acc
    )
  )
)

;; Get comparison history for submission pair
(define-read-only (get-comparison-history (submission-id-1 uint) (submission-id-2 uint))
  (let
    (
      (primary-analysis (map-get? similarity-analysis { submission-id-1: submission-id-1, submission-id-2: submission-id-2 }))
      (reverse-analysis (map-get? similarity-analysis { submission-id-1: submission-id-2, submission-id-2: submission-id-1 }))
    )
    (if (is-some primary-analysis)
      primary-analysis
      reverse-analysis
    )
  )
)

;; Utility functions

;; Validate analyzer authorization
(define-read-only (is-authorized-analyzer (analyzer principal))
  (let
    (
      (auth-data (map-get? authorized-analyzers { analyzer: analyzer }))
    )
    (match auth-data
      data (get is-authorized data)
      false
    )
  )
)

;; Get total flagged submissions
(define-read-only (get-total-flagged-submissions)
  (var-get flagged-submissions-count)
)

;; Get analysis efficiency metrics
(define-read-only (get-analysis-efficiency)
  (let
    (
      (total-comparisons (var-get total-comparisons-performed))
      (total-submissions (var-get analysis-id-counter))
    )
    {
      comparisons-performed: total-comparisons,
      analyses-completed: total-submissions,
      efficiency-ratio: (if (> total-submissions u0) (/ (* total-comparisons u100) total-submissions) u0)
    }
  )
)
