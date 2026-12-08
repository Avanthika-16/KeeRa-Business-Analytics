import React, { useEffect, useState } from "react";
import "./PublicEnquiry.css";

const API = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\\/+$/, "");

function PublicEnquiry() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    client_name: "",
    email: "",
    phone: "",
    company_name: "",
    industry: "",
    region: "",
    service_id: "",
    enquiry_title: "",
    description: "",
    expected_budget: "",
  });

  useEffect(() => {
    fetchServices();
  }, []);

  const fetchServices = async () => {
    try {
      const response = await fetch(`${API}/api/public/services`);

      if (!response.ok) {
        throw new Error("Unable to load services");
      }

      const data = await response.json();
      setServices(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess(false);

    if (!form.client_name.trim()) {
      setError("Please enter your name.");
      return;
    }

    if (!form.email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!form.enquiry_title.trim()) {
      setError("Please enter an enquiry title.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/api/public/enquiries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          service_id: form.service_id || null,
          expected_budget: form.expected_budget
            ? Number(form.expected_budget)
            : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to submit your enquiry."
        );
      }

      setSuccess(true);

      setForm({
        client_name: "",
        email: "",
        phone: "",
        company_name: "",
        industry: "",
        region: "",
        service_id: "",
        enquiry_title: "",
        description: "",
        expected_budget: "",
      });

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="public-page">

      <div className="public-background"></div>

      <div className="public-container">

        <div className="public-brand">
          <div className="public-logo">K</div>

          <div>
            <h2>KeeRa</h2>
            <span>Business Analytics</span>
          </div>
        </div>

        <div className="public-heading">
          <span className="public-tag">
            LET'S WORK TOGETHER
          </span>

          <h1>
            Tell us about your
            <span> business needs.</span>
          </h1>

          <p>
            Have a project or business requirement in mind?
            Share your enquiry with us. Our team will review
            your requirements and get back to you.
          </p>
        </div>

        <div className="public-form-card">

          {success ? (

            <div className="public-success">

              <div className="success-icon">✓</div>

              <h2>Enquiry Submitted!</h2>

              <p>
                Thank you for contacting KeeRa Business Analytics.
                Your enquiry has been received successfully.
                Our team will review your requirements and contact you.
              </p>

              <button
                onClick={() => setSuccess(false)}
                className="public-submit"
              >
                Submit Another Enquiry
              </button>

            </div>

          ) : (

            <form onSubmit={handleSubmit}>

              <div className="form-heading">
                <h2>Enquiry Form</h2>
                <p>
                  Fill in the details below to get started.
                </p>
              </div>

              {error && (
                <div className="public-error">
                  {error}
                </div>
              )}

              <h3 className="form-section-title">
                Your Information
              </h3>

              <div className="public-grid">

                <div className="public-field">
                  <label>Full Name *</label>

                  <input
                    type="text"
                    name="client_name"
                    value={form.client_name}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                    required
                  />
                </div>

                <div className="public-field">
                  <label>Email Address *</label>

                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    required
                  />
                </div>

                <div className="public-field">
                  <label>Phone Number</label>

                  <input
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="Enter phone number"
                  />
                </div>

                <div className="public-field">
                  <label>Company Name</label>

                  <input
                    type="text"
                    name="company_name"
                    value={form.company_name}
                    onChange={handleChange}
                    placeholder="Your company"
                  />
                </div>

                <div className="public-field">
                  <label>Industry</label>

                  <select
                    name="industry"
                    value={form.industry}
                    onChange={handleChange}
                  >
                    <option value="">Select industry</option>
                    <option value="Technology">Technology</option>
                    <option value="Healthcare">Healthcare</option>
                    <option value="Education">Education</option>
                    <option value="Finance">Finance</option>
                    <option value="Manufacturing">Manufacturing</option>
                    <option value="Retail">Retail</option>
                    <option value="Consulting">Consulting</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="public-field">
                  <label>Region / Location</label>

                  <input
                    type="text"
                    name="region"
                    value={form.region}
                    onChange={handleChange}
                    placeholder="Enter your location"
                  />
                </div>

              </div>

              <h3 className="form-section-title">
                Your Requirements
              </h3>

              <div className="public-grid">

                <div className="public-field">
                  <label>Service Required</label>

                  <select
                    name="service_id"
                    value={form.service_id}
                    onChange={handleChange}
                  >
                    <option value="">Select a service</option>

                    {services.map((service) => (
                      <option
                        key={service.service_id}
                        value={service.service_id}
                      >
                        {service.service_name}
                      </option>
                    ))}

                  </select>
                </div>

                <div className="public-field">
                  <label>Expected Budget (₹)</label>

                  <input
                    type="number"
                    name="expected_budget"
                    value={form.expected_budget}
                    onChange={handleChange}
                    placeholder="Enter estimated budget"
                    min="0"
                  />
                </div>

                <div className="public-field full-width">
                  <label>Enquiry Title *</label>

                  <input
                    type="text"
                    name="enquiry_title"
                    value={form.enquiry_title}
                    onChange={handleChange}
                    placeholder="What do you need help with?"
                    required
                  />
                </div>

                <div className="public-field full-width">
                  <label>Describe Your Requirements</label>

                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Tell us more about your project, goals and requirements..."
                    rows="5"
                  />
                </div>

              </div>

              <button
                type="submit"
                className="public-submit"
                disabled={loading}
              >
                {loading
                  ? "Submitting..."
                  : "Submit Enquiry →"}
              </button>

              <p className="public-privacy">
                Your information will be used to respond to your enquiry.
              </p>

            </form>

          )}

        </div>

        <div className="public-footer">
          © 2026 KeeRa Business Analytics. All rights reserved.
        </div>

      </div>
    </div>
  );
}

export default PublicEnquiry;
