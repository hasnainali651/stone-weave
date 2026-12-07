"use client";

import React from "react";
import { motion } from "framer-motion";
import Image from "next/image";

export function Mission() {
  const revealVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] as const },
    },
  };

  return (
    <section
      id="mission"
      className="relative bg-black py-32 overflow-hidden bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.05)_0%,rgba(0,0,0,0)_70%)]"
    >
      <div className="absolute top-0 inset-x-0 h-32 bg-linear-to-b from-black to-transparent pointer-events-none" />
      <div className="max-w-[1280px] mx-auto px-4 md:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-32 items-center">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={revealVariants}
          >
            <span className="font-mono text-sm uppercase tracking-[0.2em] text-outline mb-4 block">
              What We Do
            </span>
            <h2 className="font-sans text-4xl font-semibold tracking-tight text-white mb-8">
              Natural Language to Production Code
            </h2>
            <div className="space-y-6 font-sans text-base text-on-surface-variant">
              <p>
                Stone Weave is a SaaS platform that converts natural language prompts
                into production-ready web applications in seconds. Simply describe what
                you want to build in plain English, and our AI generates complete applications
                with HTML, CSS, and JavaScript.
              </p>
              <p>
                Designed for{" "}
                <strong className="text-white font-medium">
                  developers, designers, and non-technical users
                </strong>
                {" "}who want to rapidly prototype and deploy web applications without
                writing code from scratch. A true competitor to Vercel v0 and Bolt.new.
              </p>
            </div>
          </motion.div>

          <motion.div
            className="relative group"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={{
              hidden: { opacity: 0, y: 30 },
              visible: {
                opacity: 1,
                y: 0,
                transition: {
                  duration: 0.8,
                  ease: [0.16, 1, 0.3, 1],
                  delay: 0.2,
                },
              },
            }}
          >
            <div className="aspect-square bg-white/5 backdrop-blur-xl border border-white/10 overflow-hidden rounded-sm relative">
              <Image
                alt="Futuristic architect working in a minimalist digital environment"
                className="w-full h-full object-cover grayscale opacity-60 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuCM7mjlgTKg4cjYguEbob0pY9IWT-pbObBBaW9XXgSXNtjNvGuKB0j_1Go485C3KTKUGwLzHdXbtJ2kh6F7SfPjkE6meCHTViGHWTxWg1Lw6jR946C28JvLUVN3y_qTaw_7yKT8KLdAbwrTU8QZEhtdPBLuuJcrHIhm_XcQh5hPd03utHAQqPqZlTnXvW0j9us7_OzYyXm_Xco4TP0bhNA3JS9cORJuiGpUebMpEDvfLI9iteJzlH4g9Ylg2ivDNxa5z4pgZsrXEs2F"
                width={1280}
                height={1280}
                priority
              />
            </div>

            <div className="absolute -bottom-4 -right-8 p-8 bg-[#1a1a1a]/80 backdrop-blur-xl border border-white/10 border-l-4 border-l-primary shadow-2xl">
              <div className="font-mono text-xs text-primary mb-2 uppercase tracking-wider">
                LATENCY REDUCTION
              </div>
              <div className="font-sans text-4xl font-bold text-white">
                -94%
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
