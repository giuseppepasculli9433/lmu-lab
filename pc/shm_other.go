//go:build !windows

package main

import (
	"fmt"
	"os"
	"syscall"
)

type shm struct {
	f    *os.File
	data []byte
}

// openShm su Linux legge /dev/shm/<name> (Proton/Wine o test).
func openShm(name string, size int) (*shm, error) {
	f, err := os.Open("/dev/shm/" + name)
	if err != nil {
		return nil, fmt.Errorf("memoria %s non trovata: %v", name, err)
	}
	st, _ := f.Stat()
	if st.Size() < int64(size) {
		f.Close()
		return nil, fmt.Errorf("memoria %s troppo piccola", name)
	}
	data, err := syscall.Mmap(int(f.Fd()), 0, size, syscall.PROT_READ, syscall.MAP_SHARED)
	if err != nil {
		f.Close()
		return nil, err
	}
	return &shm{f: f, data: data}, nil
}

func (s *shm) close() {
	if s == nil {
		return
	}
	syscall.Munmap(s.data)
	s.f.Close()
}
