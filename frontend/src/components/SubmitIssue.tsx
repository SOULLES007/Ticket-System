/**
 * SubmitIssue Component
 *
 * Purpose: Public ticket submission form
 * Features:
 * - Dynamic form fields based on issue type selection
 * - File upload support
 * - JWT authentication for submission
 * - Generates unique ticket UID
 * - Success confirmation with ticket UID display
 * - No authentication required for users
 *
 * Usage: Main landing page for users to submit support tickets
 */

import React, { useState } from 'react';
import '../App.css';

const SubmitIssue: React.FC = () => {
  const [submitting, setSubmitting] = useState(false);

  // Toggle the additional form based on selected issue
  const toggleAdditionalForm = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedValue = e.target.value;

    // Hide all forms first
    const forms = document.querySelectorAll('.additional-form');
    forms.forEach(form => {
      (form as HTMLElement).style.display = 'none';
    });

    // Show the selected form
    if (selectedValue) {
      const formToShow = document.getElementById(`${selectedValue}Form`);
      if (formToShow) {
        (formToShow as HTMLElement).style.display = 'block';
      }
    }
  };

  // Confirm submission
  const confirmSubmission = (): boolean => {
    return window.confirm("Are you sure you want to submit this issue?");
  };

  // Validation functions
  const validateField = (fieldName: string, value: string, rules: any): string | null => {
    if (!value && rules.required) {
      return `${rules.label} is required`;
    }

    if (!value) return null; // Skip other validations if empty and not required

    // Numeric validation
    if (rules.numeric && !/^\d+$/.test(value)) {
      return `${rules.label} must contain only digits`;
    }

    // Length validation
    if (rules.length && value.length !== rules.length) {
      return `${rules.label} must be exactly ${rules.length} digits`;
    }

    // Min/Max length validation
    if (rules.minLength && value.length < rules.minLength) {
      return `${rules.label} must be at least ${rules.minLength} characters`;
    }

    if (rules.maxLength && value.length > rules.maxLength) {
      return `${rules.label} must not exceed ${rules.maxLength} characters`;
    }

    // Pattern validation
    if (rules.pattern && !rules.pattern.test(value)) {
      return rules.patternMessage || `${rules.label} format is invalid`;
    }

    return null;
  };

  // Validation rules for different fields
  const validationRules: Record<string, any> = {
    account: {
      label: 'Account ID',
      required: true,
      numeric: true,
      length: 10,
    },
    amountDeposit: {
      label: 'Amount Deposit',
      required: true,
      pattern: /^\d+(\.\d{1,2})?$/,
      patternMessage: 'Amount must be a valid number (e.g., 1000 or 1000.50)',
    },
    utrNumber: {
      label: 'UTR Number',
      required: true,
      numeric: true,
      length: 12,
    },
    orderNumber: {
      label: 'Order Number',
      required: true,
      numeric: true,
      minLength: 10,
      maxLength: 20,
    },
    withdrawalOrderNumber: {
      label: 'Withdrawal Order Number',
      required: true,
      numeric: true,
      minLength: 10,
      maxLength: 20,
    },
    withdrawalAmount: {
      label: 'Withdrawal Amount',
      required: true,
      pattern: /^\d+(\.\d{1,2})?$/,
      patternMessage: 'Amount must be a valid number (e.g., 1000 or 1000.50)',
    },
    bankAccountNumber: {
      label: 'Bank Account Number',
      required: true,
      numeric: true,
      minLength: 9,
      maxLength: 18,
    },
    ifscCode: {
      label: 'IFSC Code',
      required: true,
      length: 11,
      pattern: /^[A-Z]{4}0[A-Z0-9]{6}$/,
      patternMessage: 'IFSC Code must be 11 characters (e.g., SBIN0001234)',
    },
    phoneNumber: {
      label: 'Phone Number',
      required: true,
      numeric: true,
      length: 10,
    },
    winingStartPeriodNo: {
      label: 'Start of winning period',
      required: true,
      numeric: true,
      length: 10,
    },
    winingEndPeriodNo: {
      label: 'End of winning period',
      required: true,
      numeric: true,
      length: 10,
    },
    consecutiveWinStreak: {
      label: 'Consecutive Win Streak',
      required: true,
      pattern: /^(8|18|28|38|48)$/,
      patternMessage: 'Win Streak must be one of: 8, 18, 28, 38, or 48',
    },
  };

  // Validate form fields
  const validateForm = (formData: FormData): string | null => {
    const issue = formData.get('issue') as string;

    // Validate Account ID (always required)
    const accountId = formData.get('account') as string;
    const accountError = validateField('account', accountId, validationRules.account);
    if (accountError) return accountError;

    // Validate fields based on issue type
    if (issue === 'depositNotReceived') {
      const fields = ['amountDeposit', 'utrNumber', 'orderNumber'];
      for (const field of fields) {
        const value = formData.get(field) as string;
        const error = validateField(field, value, validationRules[field]);
        if (error) return error;
      }
    } else if (issue === 'withdrawalProblem') {
      const fields = ['withdrawalOrderNumber', 'withdrawalAmount'];
      for (const field of fields) {
        const value = formData.get(field) as string;
        const error = validateField(field, value, validationRules[field]);
        if (error) return error;
      }
    } else if (issue === 'modifyBankAccount' || issue === 'changeBankAccount') {
      const fields = ['bankAccountNumber', 'ifscCode', 'phoneNumber'];
      for (const field of fields) {
        const value = formData.get(field) as string;
        const error = validateField(field, value, validationRules[field]);
        if (error) return error;
      }
    } else if (issue === 'wingo1MinWinStreakBonus') {
      const fields = ['winingStartPeriodNo', 'winingEndPeriodNo', 'consecutiveWinStreak'];
      for (const field of fields) {
        const value = formData.get(field) as string;
        const error = validateField(field, value, validationRules[field]);
        if (error) return error;
      }
    }

    return null;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const formElement = e.target as HTMLFormElement;
    const formData = new FormData(formElement);

    // Validate form
    const validationError = validateForm(formData);
    if (validationError) {
      alert(`❌ Validation Error:\n\n${validationError}`);
      return;
    }

    if (!confirmSubmission()) {
      return;
    }

    setSubmitting(true);

    try {

      // Get token from localStorage (required for ticket submission)
      const token = localStorage.getItem('token');
      if (!token) {
        // If no token, create a guest user token automatically
        // For now, we'll require authentication
        alert('Please login first to submit a ticket.');
        setSubmitting(false);
        return;
      }

      const response = await fetch('/api/submit_issue', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData
      });

      const result = await response.json();

      if (result.success) {
        // Show success message with ticket UID prominently
        const ticketUid = result.ticketUid;

        // Save ticket UID to localStorage for easy access
        const savedTickets = localStorage.getItem('savedTickets');
        let ticketsArray = savedTickets ? JSON.parse(savedTickets) : [];

        // Add new ticket if not already in the list
        if (!ticketsArray.includes(ticketUid)) {
          ticketsArray.unshift(ticketUid); // Add to beginning of array
          localStorage.setItem('savedTickets', JSON.stringify(ticketsArray));
        }

        // Set as current ticket
        localStorage.setItem('currentTicketUid', ticketUid);

        const message = `
🎉 Issue submitted successfully!

Your Ticket UID is:
${ticketUid}

✅ This ticket has been automatically saved!
You can view it anytime in "My Tickets" section.

📝 TIP: You can also manually enter this UID in "My Tickets" if needed.
        `.trim();

        alert(message);
        formElement.reset(); // Reset the form

        // Hide all additional forms
        const forms = document.querySelectorAll('.additional-form');
        forms.forEach(form => {
          (form as HTMLElement).style.display = 'none';
        });
      } else {
        alert(result.message || 'Failed to submit issue. Please try again.');
      }
    } catch (error) {
      console.error('[SubmitIssue] Error submitting issue:', error);
      alert('An error occurred while submitting. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <div className="header-logo">
        <img height="50px" width="200px" src="/logo.png" alt="Logo" />
      </div>
      <div className="header-title">Self-service Center</div>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="issue">Issue List:</label>
          <select
            id="issue"
            name="issue"
            onChange={toggleAdditionalForm}
            required
          >
            <option value="">Please select the issue you are applying for</option>
            <option value="depositNotReceived">Deposit Not Received</option>
            <option value="withdrawalProblem">Withdrawal Problem</option>
            <option value="modifyBankAccount">Modify Bank Account</option>
            <option value="changeBankAccount">Change Bank Account</option>
            <option value="wingo1MinWinStreakBonus">Wingo 1 Min Win Streak Bonus</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="account"> Account ID:</label>
          <input
            type="text"
            id="account"
            name="account"
            placeholder="Enter ID account"
            required
          />
        </div>

        {/* Deposit Not Received Form */}
        <div id="depositNotReceivedForm" className="additional-form">
          <div className="form-group">
            <label htmlFor="amountDeposit">Amount Deposit:</label>
            <input
              type="text"
              id="amountDeposit"
              name="amountDeposit"
              placeholder="Enter Amount Deposit"
            />
          </div>
          <div className="form-group">
            <label htmlFor="utrNumber">UTR Number:</label>
            <input
              type="text"
              id="utrNumber"
              name="utrNumber"
              placeholder="Enter UTR Number"
            />
          </div>
          <div className="form-group">
            <label htmlFor="upiid">Receiver UPI ID:</label>
            <input
              type="text"
              id="upiid"
              name="upiid"
              placeholder="Enter Receiver UPI ID"
            />
          </div>
          <div className="form-group">
            <label htmlFor="depositProof">Deposit Proof Receipt:</label>
            <input
              type="file"
              id="depositProof"
              name="depositProof"
            />
          </div>
          <div className="form-group">
            <label htmlFor="orderNumber">Order Number:</label>
            <input
              type="text"
              id="orderNumber"
              name="orderNumber"
              placeholder="Enter Order Number"
            />
          </div>
        </div>

        {/* Withdrawal Problem Form */}
        <div id="withdrawalProblemForm" className="additional-form">
          <div className="form-group">
            <label htmlFor="withdrawalOrderNumber">Withdrawal Order Number:</label>
            <input
              type="text"
              id="withdrawalOrderNumber"
              name="withdrawalOrderNumber"
              placeholder="Enter Withdrawal Order Number"
            />
          </div>
          <div className="form-group">
            <label htmlFor="withdrawalAmount">Withdrawal Amount:</label>
            <input
              type="text"
              id="withdrawalAmount"
              name="withdrawalAmount"
              placeholder="Enter Withdrawal Amount"
            />
          </div>
        </div>

        {/* Modify Bank Account Form */}
        <div id="modifyBankAccountForm" className="additional-form">
          <div className="form-group">
            <label htmlFor="screenshot">Screenshot of Game ID:</label>
            <input
              type="file"
              id="screenshot"
              name="screenshot"
            />
          </div>
          <div className="form-group">
            <label htmlFor="identificationCard">Photo of Identification Card:</label>
            <input
              type="file"
              id="identificationCard"
              name="identificationCard"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bankAccountPhoto">Photo of Bank Account:</label>
            <input
              type="file"
              id="bankAccountPhoto"
              name="bankAccountPhoto"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bankName">Bank Name:</label>
            <input
              type="text"
              id="bankName"
              name="bankName"
              placeholder="Enter Bank Name"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bankAccountHolder">Bank Account Holder Name:</label>
            <input
              type="text"
              id="bankAccountHolder"
              name="bankAccountHolder"
              placeholder="Enter Bank Account Holder Name"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bankAccountNumber">Bank Account Number:</label>
            <input
              type="text"
              id="bankAccountNumber"
              name="bankAccountNumber"
              placeholder="Enter Bank Account Number"
            />
          </div>
          <div className="form-group">
            <label htmlFor="ifscCode">IFSC Code:</label>
            <input
              type="text"
              id="ifscCode"
              name="ifscCode"
              placeholder="Enter IFSC Code"
            />
          </div>
          <div className="form-group">
            <label htmlFor="phoneNumber">Phone Number:</label>
            <input
              type="text"
              id="phoneNumber"
              name="phoneNumber"
              placeholder="Enter Phone Number"
            />
          </div>
        </div>

        {/* Change Bank Account Form */}
        <div id="changeBankAccountForm" className="additional-form">
          <div className="form-group">
            <label htmlFor="screenshot">Screenshot of Game ID:</label>
            <input
              type="file"
              id="screenshot"
              name="screenshot"
            />
          </div>
          <div className="form-group">
            <label htmlFor="identificationCard">Photo of Identification Card:</label>
            <input
              type="file"
              id="identificationCard"
              name="identificationCard"
            />
          </div>
          <div className="form-group">
            <label htmlFor="oldBankPassbook">Photo of Old Bank Passbook:</label>
            <input
              type="file"
              id="oldBankPassbook"
              name="oldBankPassbook"
            />
          </div>
          <div className="form-group">
            <label htmlFor="newBankPassbook">Photo of New Bank Passbook:</label>
            <input
              type="file"
              id="newBankPassbook"
              name="newBankPassbook"
            />
          </div>
          <div className="form-group">
            <label htmlFor="latestDepositProof">Latest Deposit Receipt Proof:</label>
            <input
              type="file"
              id="latestDepositProof"
              name="latestDepositProof"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bankName">Bank Name:</label>
            <input
              type="text"
              id="bankName"
              name="bankName"
              placeholder="Enter Bank Name"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bankAccountHolder">Bank Account Holder Name:</label>
            <input
              type="text"
              id="bankAccountHolder"
              name="bankAccountHolder"
              placeholder="Enter Bank Account Holder Name"
            />
          </div>
          <div className="form-group">
            <label htmlFor="bankAccountNumber">Bank Account Number:</label>
            <input
              type="text"
              id="bankAccountNumber"
              name="bankAccountNumber"
              placeholder="Enter Bank Account Number"
            />
          </div>
          <div className="form-group">
            <label htmlFor="ifscCode">IFSC Code:</label>
            <input
              type="text"
              id="ifscCode"
              name="ifscCode"
              placeholder="Enter IFSC Code"
            />
          </div>
          <div className="form-group">
            <label htmlFor="phoneNumber">Phone Number:</label>
            <input
              type="text"
              id="phoneNumber"
              name="phoneNumber"
              placeholder="Enter Phone Number"
            />
          </div>
          <div className="form-group">
            <label htmlFor="reasonForChange">Reason for Changing Bank Details:</label>
            <input
              type="text"
              id="reasonForChange"
              name="reasonForChange"
              placeholder="Enter the Reason for Changing Bank Details"
            />
          </div>
        </div>

        {/* Wingo 1 Min Win Streak Bonus Form */}
        <div id="wingo1MinWinStreakBonusForm" className="additional-form">
          <div className="form-group">
            <label htmlFor="winingStartPeriodNo">Start of winning period:</label>
            <input
              type="text"
              id="winingStartPeriodNo"
              name="winingStartPeriodNo"
              placeholder="Enter Start of winning period"
            />
          </div>
          <div className="form-group">
            <label htmlFor="winingEndPeriodNo">End of winning period:</label>
            <input
              type="text"
              id="winingEndPeriodNo"
              name="winingEndPeriodNo"
              placeholder="Enter End of winning period"
            />
          </div>
          <div className="form-group">
            <label htmlFor="consecutiveWinStreak">Consecutive Win Streak Times (8/18/28/38/48):</label>
            <input
              type="text"
              id="consecutiveWinStreak"
              name="consecutiveWinStreak"
              placeholder="Consecutive Win Streak Times"
            />
          </div>
        </div>

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Submitting...' : 'Submit Issue'}
        </button>
      </form>
    </div>
  );
};

export default SubmitIssue;
