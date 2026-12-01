# Retail Sales Intelligence Dashboard

A data-driven Retail Sales Intelligence Dashboard built using AI-assisted app development with Google AI Studio. The application helps retail businesses monitor sales performance, analyze regional trends, track store performance, and generate actionable business insights.

## 🚀 Live Application

[Open Retail Sales Intelligence Dashboard](https://retail-sales.pages.dev/)

## 📌 Project Overview

This application analyzes retail sales data across multiple regions and stores. It provides interactive KPI cards, visualizations, filters, business insights, and export functionality to support data-driven decision-making.

## ✨ Key Features

- **Excel Data Upload:** Upload retail weekly sales and store master datasets.
- **KPI Dashboard:** View Net Sales, Target Achievement, Average Transaction Value, Return Rate, and Discount Rate.
- **Interactive Charts:** Analyze weekly sales trends, regional performance, category performance, store rankings, and stockout risk.
- **Dynamic Filters:** Filter data by week, region, store, city, store format, and product category.
- **Business Insights:** Identify top and bottom-performing regions, stores missing targets, and high-return categories.
- **Data Export:** Download filtered sales data and business insights reports.
- **Data Validation:** Handle invalid file uploads and reset dashboard data.

## 🛠️ Technologies Used

- Google AI Studio – AI-assisted application development
- React – User interface development
- JavaScript – Application logic and calculations
- SheetJS (xlsx) – Excel file processing
- Recharts – Data visualization
- HTML and CSS – Application structure and styling

## 📂 Datasets

The application uses two synthetic datasets:

1. `retail_weekly_sales.xlsx` – Weekly retail sales data.
2. `store_master.xlsx` – Store details and regional information.

These datasets are used for analysis and dashboard reporting.

## 📊 Key Business Metrics

| Metric | Calculation |
|---|---|
| Net Sales | Total Net Sales |
| Target Achievement | Net Sales / Sales Target × 100 |
| Average Transaction Value | Net Sales / Total Transactions |
| Return Rate | Return Amount / Net Sales × 100 |
| Discount Rate | Discount Amount / Gross Sales × 100 |

## 🧪 Testing

The following application features were tested:

- Excel file uploads
- Dashboard filters
- Interactive charts
- Business insights
- CSV and insights report exports
- Invalid file handling
- Dashboard reset functionality

KPI calculations should also be validated against the original datasets to ensure accuracy.

## 🔒 Data Privacy

- Uses synthetic retail datasets.
- No confidential business or customer information is used.
- Data processing is performed within the application.

## 🎯 Project Objective

To build an AI-assisted Retail Sales Intelligence application that transforms raw retail data into meaningful visual insights and supports better business decisions.

## 👩‍💻 Project Information

**Project:** Retail Sales Intelligence App  
**Program:** Stack AI Foundation – AI Native App Building – Level 1  
**Development Tool:** Google AI Studio

---

**Live Demo:** https://retail-sales.pages.dev/
