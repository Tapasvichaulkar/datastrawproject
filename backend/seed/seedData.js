
import "dotenv/config";

import mongoose from "mongoose";

import connectDB from "../config/db.js";

import Brand from "../models/Brand.js";
import Process from "../models/Process.js";
import Pod from "../models/Pod.js";
import Employee from "../models/Employee.js";
import Assignment from "../models/Assignment.js";
import WorkingRule from "../models/WorkingRule.js";

async function seedData() {
  try {
    await connectDB();

    // Clear existing data before inserting fresh sample data
    await Promise.all([
      Brand.deleteMany({}),
      Process.deleteMany({}),
      Pod.deleteMany({}),
      Employee.deleteMany({}),
      Assignment.deleteMany({}),
      WorkingRule.deleteMany({}),
    ]);

    // 1. Create Brands
    const brands = await Brand.insertMany([
      {
        name: "Northstar Retail",
        description: "Retail customer support",
      },
      {
        name: "Aster Finance",
        description: "Financial operations",
      },
      {
        name: "CloudNine",
        description: "Technology support",
      },
    ]);

    // 2. Create Processes
    const processes = await Process.insertMany([
      {
        name: "Customer Support",
        brand: brands[0]._id,
      },
      {
        name: "Order Management",
        brand: brands[0]._id,
      },
      {
        name: "Account Operations",
        brand: brands[1]._id,
      },
      {
        name: "Technical Support",
        brand: brands[2]._id,
      },
    ]);

    // 3. Create Pods
    const pods = await Pod.insertMany([
      {
        name: "Pod Alpha",
        process: processes[0]._id,
        leadName: "Team Lead A",
      },
      {
        name: "Pod Beta",
        process: processes[1]._id,
        leadName: "Team Lead B",
      },
      {
        name: "Pod Gamma",
        process: processes[2]._id,
        leadName: "Team Lead C",
      },
      {
        name: "Pod Delta",
        process: processes[3]._id,
        leadName: "Team Lead D",
      },
    ]);

    // 4. Employee names
    const employeeNames = [
      "Aarav Shah",
      "Isha Patil",
      "Rohan Mehta",
      "Ananya Desai",
      "Vivaan Joshi",
      "Diya Kulkarni",
      "Aditya Rao",
      "Saanvi Gupta",
      "Arjun Nair",
      "Kavya Iyer",
      "Reyansh Singh",
      "Mira Khan",
      "Atharv More",
      "Aditi Pawar",
      "Kabir Das",
      "Sara Fernandes",
      "Krish Malhotra",
      "Nisha Shetty",
      "Dev Bhat",
      "Tara Menon",
      "Omkar Jadhav",
      "Pooja Verma",
      "Neil D'Souza",
      "Riya Kapoor",
      "Yash Chavan",
      "Zara Ali",
      "Manav Sethi",
      "Myra Ghosh",
      "Siddharth Bose",
      "Kiara Jain",
      "Pranav Pillai",
      "Avni Shah",
    ];

    // 5. Create Employees
    const employees = await Employee.insertMany(
      employeeNames.map((name, index) => ({
        employeeId: `DST${String(index + 1).padStart(3, "0")}`,
        name,
        email: `employee${index + 1}@datastraw.example`,

        brand: brands[index % brands.length]._id,
        process: processes[index % processes.length]._id,
        pod: pods[index % pods.length]._id,

        skills: ["Customer Support", "Excel"],

        status: "Active",

        weeklyOffs: index % 2 === 0 ? [0, 1] : [5, 6],

        maxConsecutiveWorkDays: 6,

        shiftPreference: [
          "Any",
          "Morning",
          "Afternoon",
          "Night",
        ][index % 4],
      }))
    );

    // 6. Create Assignments
    const startDate = new Date();
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);

    const assignments = employees.map((employee, index) => ({
      employee: employee._id,
      brand: employee.brand,
      process: employee.process,
      pod: employee.pod,

      shift: [
        "Morning",
        "Afternoon",
        "Night",
        "General",
      ][index % 4],

      effectiveFrom: startDate,
      weeklyHours: 40,
      active: true,
    }));

    await Assignment.insertMany(assignments);

    // 7. Create Working Rules
    await WorkingRule.insertMany([
      {
        name: "Standard weekday operations",
        workingDays: [1, 2, 3, 4, 5],
        minimumStaff: 2,
        maximumStaff: 10,
        allowedShifts: ["Morning", "Afternoon"],
        startTime: "09:00",
        endTime: "21:00",
        active: true,
      },
      {
        name: "Weekend support",
        workingDays: [0, 6],
        minimumStaff: 1,
        maximumStaff: 5,
        allowedShifts: ["General"],
        startTime: "10:00",
        endTime: "18:00",
        active: true,
      },
    ]);

    console.log("--------------------------------");
    console.log("Seed data created successfully!");
    console.log(`Brands: ${brands.length}`);
    console.log(`Processes: ${processes.length}`);
    console.log(`Pods: ${pods.length}`);
    console.log(`Employees: ${employees.length}`);
    console.log(`Assignments: ${assignments.length}`);
    console.log("Working Rules: 2");
    console.log("--------------------------------");

  } catch (error) {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedData();
